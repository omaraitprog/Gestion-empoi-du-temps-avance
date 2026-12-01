<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\AnnualTrack;
use App\Models\CalendarPeriod;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use App\Services\PublicApi\PublishedPdfService;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PublicVisitorApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_offerings_only_list_published_tracks_with_ulids(): void
    {
        $draftTrack = AnnualTrack::query()->first();
        TimetableVersion::query()->create([
            'annual_track_id' => $draftTrack->id,
            'number' => 99,
            'status' => TimetableVersion::STATUS_DRAFT,
            'created_by' => User::query()->first()->id,
        ]);

        $response = $this->getJson('/api/public/offerings')->assertOk();
        $data = $response->json('data');
        $this->assertNotEmpty($data);
        foreach ($data as $offering) {
            $this->assertMatchesRegularExpression('/^[0-9A-HJKMNP-TV-Z]{26}$/i', $offering['id']);
            $this->assertArrayHasKey('version', $offering);
            $this->assertArrayNotHasKey('email', $offering);
        }
        $this->assertSame(4, count($data));
    }

    public function test_timetable_rejects_period_longer_than_31_days_and_unknown_ulid(): void
    {
        $offering = $this->getJson('/api/public/offerings')->json('data.0.id');

        $this->getJson('/api/public/timetable?offering='.$offering.'&from=2026-11-01&to=2026-12-10')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('to');

        $this->getJson('/api/public/timetable?offering=01INVALIDULID0000000000000&from=2026-11-30&to=2026-12-06')
            ->assertNotFound();
    }

    public function test_timetable_returns_occurrences_and_suspends_courses_during_ds(): void
    {
        $offering = collect($this->getJson('/api/public/offerings')->json('data'))
            ->firstWhere('code', 'GLIN');

        $week = $this->getJson('/api/public/timetable?offering='.$offering['id'].'&from=2026-11-30&to=2026-12-06')
            ->assertOk()
            ->json();

        $this->assertSame(1, $week['version']['number']);
        $this->assertNotEmpty($week['occurrences']);
        $this->assertSame('GLIN', $week['offering']['code']);

        $dsWeek = $this->getJson('/api/public/timetable?offering='.$offering['id'].'&from=2026-12-14&to=2026-12-20')
            ->assertOk()
            ->json();

        $regular = collect($dsWeek['occurrences'])->where('category', 'regular');
        $this->assertTrue($regular->isEmpty(), 'Les cours récurrents doivent être suspendus pendant la DS.');
        $this->assertNotEmpty($dsWeek['suspensions']);
    }

    public function test_draft_sessions_are_never_exposed(): void
    {
        $track = AnnualTrack::query()->whereHas('program', fn ($q) => $q->where('code', 'GLIN'))->first();
        $draft = TimetableVersion::query()->create([
            'annual_track_id' => $track->id,
            'number' => 2,
            'status' => TimetableVersion::STATUS_DRAFT,
        ]);
        $module = Module::query()->first();
        $group = StudentGroup::query()->where('annual_track_id', $track->id)->first();
        $teacher = User::query()->whereHas('roles', fn ($q) => $q->where('role', UserRole::TEACHER))->first();
        $session = TimetableSession::query()->create([
            'timetable_version_id' => $draft->id,
            'module_id' => $module->id,
            'type' => 'Secret',
            'category' => 'regular',
            'kind' => 'one_off',
            'event_date' => '2026-12-01',
            'start_time' => '12:00',
            'end_time' => '13:00',
            'mode' => 'onsite',
            'room_id' => Room::query()->first()->id,
        ]);
        $session->groups()->attach($group->id);
        $session->teachers()->attach($teacher->id);

        $payload = $this->getJson('/api/public/timetable?offering='.$track->public_id.'&from=2026-11-30&to=2026-12-06')
            ->assertOk()
            ->json('occurrences');

        $this->assertFalse(collect($payload)->contains(fn ($o) => $o['type'] === 'Secret'));
    }

    public function test_public_announcements_hide_online_url_and_drafts(): void
    {
        $response = $this->getJson('/api/public/announcements')->assertOk();
        $data = $response->json('data');
        $this->assertNotEmpty($data);
        foreach ($data as $item) {
            $this->assertArrayNotHasKey('online_url', $item);
            $this->assertArrayHasKey('teacher', $item);
            $this->assertArrayHasKey('program', $item);
        }
        $this->assertFalse(collect($data)->contains(fn ($i) => str_contains($i['body'], 'ne doit pas apparaître')));
    }

    public function test_authenticated_user_can_read_online_link(): void
    {
        $announcement = Announcement::query()->where('type', 'online')->where('status', 'validated')->first();
        $student = User::factory()->create(['email' => 'etu@edu.uiz.ac.ma']);
        $student->assignRole(UserRole::STUDENT);

        $this->actingAs($student)
            ->getJson('/api/announcements/'.$announcement->public_id.'/online-link')
            ->assertOk()
            ->assertJsonPath('online_url', 'https://meet.example.edu/glin-demo')
            ->assertJsonMissingPath('group');
    }

    public function test_non_student_cannot_read_online_link(): void
    {
        $announcement = Announcement::query()->where('type', 'online')->where('status', 'validated')->first();
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();

        $this->actingAs($teacher)
            ->getJson('/api/announcements/'.$announcement->public_id.'/online-link')
            ->assertForbidden();
        $this->actingAs($admin)
            ->getJson('/api/announcements/'.$announcement->public_id.'/online-link')
            ->assertForbidden();
    }

    public function test_exam_planning_lists_periods_and_ds_sessions(): void
    {
        $response = $this->getJson('/api/public/exams')->assertOk();
        $this->assertNotEmpty($response->json('periods'));
        $this->assertNotEmpty($response->json('exams'));
        $this->assertTrue(CalendarPeriod::query()->where('type', 'ds')->exists());
    }

    public function test_pdf_download_works_for_published_version_only(): void
    {
        $offering = collect($this->getJson('/api/public/offerings')->json('data'))->firstWhere('code', 'GLIN');
        $versionId = $offering['version']['id'];

        $this->get('/api/public/pdf/'.$offering['id'].'/'.$versionId)
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');

        $draft = TimetableVersion::query()->where('status', 'draft')->first()
            ?? TimetableVersion::query()->create([
                'annual_track_id' => AnnualTrack::query()->first()->id,
                'number' => 50,
                'status' => TimetableVersion::STATUS_DRAFT,
            ]);

        $this->getJson('/api/public/pdf/'.$offering['id'].'/'.$draft->public_id)->assertNotFound();
    }

    public function test_student_auth_flow_and_domain_guard(): void
    {
        Mail::fake();

        $this->postJson('/api/student/request-code', ['email' => 'wrong@uiz.ac.ma'])
            ->assertUnprocessable();

        $this->postJson('/api/student/request-code', ['email' => 'alice@edu.uiz.ac.ma'])
            ->assertOk()
            ->assertJsonPath('message', 'Si l’adresse est valide, un code a été envoyé.');

        $record = \App\Models\StudentLoginCode::query()->where('email', 'alice@edu.uiz.ac.ma')->latest('id')->first();
        $this->assertNotNull($record);

        // Force a known code for verification.
        $record->update(['code_hash' => Hash::make('654321')]);

        $this->postJson('/api/student/verify-code', ['email' => 'alice@edu.uiz.ac.ma', 'code' => '000000'])
            ->assertUnprocessable();

        $verify = $this->postJson('/api/student/verify-code', ['email' => 'alice@edu.uiz.ac.ma', 'code' => '654321'])
            ->assertOk()
            ->assertJsonPath('data.email', 'alice@edu.uiz.ac.ma')
            ->assertJsonStructure(['token', 'token_type', 'data']);

        $this->assertAuthenticated();
        $this->assertTrue(User::query()->where('email', 'alice@edu.uiz.ac.ma')->first()->hasRole(UserRole::STUDENT));

        $this->withToken($verify->json('token'))
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('email', 'alice@edu.uiz.ac.ma');

        $this->postJson('/api/student/verify-code', ['email' => 'alice@edu.uiz.ac.ma', 'code' => '654321'])
            ->assertUnprocessable();
    }

    public function test_public_routes_are_rate_limited(): void
    {
        $offering = $this->getJson('/api/public/offerings')->json('data.0.id');
        $hit429 = false;

        for ($i = 0; $i < 40; $i++) {
            $response = $this->getJson('/api/public/timetable?offering='.$offering.'&from=2026-11-30&to=2026-12-06');
            if ($response->status() === 429) {
                $hit429 = true;
                break;
            }
            $response->assertOk();
        }

        $this->assertTrue($hit429, 'La limitation de débit publique doit renvoyer 429.');
    }
}
