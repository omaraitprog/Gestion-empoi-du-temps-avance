<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\Announcement;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AnnouncementWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_teacher_proposes_and_coordinator_validates_without_changing_the_session_or_exposing_link(): void
    {
        [$teacher, $session, $coordinator] = $this->fixture();
        $before = $session->fresh()->getAttributes();
        $payload = $this->announcementPayload($session, [
            'type' => 'online',
            'online_url' => 'https://meet.example.edu/private-room',
        ]);

        $announcementId = $this->actingAs($teacher)->postJson('/api/announcements', $payload)
            ->assertCreated()
            ->assertJsonPath('data.status', Announcement::STATUS_PROPOSED)
            ->assertJsonMissingPath('data.online_url')
            ->json('data.id');

        $this->getJson('/api/public/announcements')->assertOk()
            ->assertJsonMissing(['body' => $payload['body']]);

        $this->actingAs($coordinator)->postJson('/api/announcements/'.$announcementId.'/validate')
            ->assertOk()->assertJsonPath('data.status', Announcement::STATUS_VALIDATED);

        $public = $this->getJson('/api/public/announcements')->assertOk();
        $published = collect($public->json('data'))->firstWhere('id', $announcementId);
        $this->assertNotNull($published);
        $this->assertSame($payload['body'], $published['body']);
        $this->assertArrayNotHasKey('online_url', $published);
        $this->assertSame($before, $session->fresh()->getAttributes());
    }

    public function test_teacher_cannot_propose_for_another_teachers_session_and_wrong_department_cannot_validate(): void
    {
        [$teacher, $session, , $otherDepartmentCoordinator] = $this->fixture();
        $otherTeacher = User::factory()->create();
        $otherTeacher->assignRole(UserRole::TEACHER);
        $this->actingAs($otherTeacher)->postJson('/api/announcements', $this->announcementPayload($session))->assertForbidden();

        $announcement = $this->actingAs($teacher)->postJson('/api/announcements', $this->announcementPayload($session))
            ->assertCreated()->json('data.id');
        $this->actingAs($otherDepartmentCoordinator)->postJson('/api/announcements/'.$announcement.'/validate')->assertForbidden();
    }

    public function test_interdepartment_shared_session_can_only_be_validated_by_an_admin(): void
    {
        [$teacher, $session, $coordinator, , $admin] = $this->fixture(true);
        $announcement = $this->actingAs($teacher)->postJson('/api/announcements', $this->announcementPayload($session))
            ->assertCreated()->json('data.id');

        $this->actingAs($coordinator)->postJson('/api/announcements/'.$announcement.'/validate')->assertForbidden();
        $this->actingAs($admin)->postJson('/api/announcements/'.$announcement.'/validate')
            ->assertOk()->assertJsonPath('data.status', Announcement::STATUS_VALIDATED);
    }

    public function test_room_conflict_is_returned_as_a_nonblocking_warning(): void
    {
        [$teacher, $session] = $this->fixture();
        $room = $session->room;
        $competitor = $session->replicate();
        $competitor->public_id = null;
        $competitor->type = 'TD';
        $competitor->save();
        $otherGroup = StudentGroup::query()->where('annual_track_id', '!=', $session->groups()->value('annual_track_id'))
            ->where('kind', 'promotion')->firstOrFail();
        $competitor->groups()->sync([$otherGroup->id]);
        $competitor->teachers()->sync([]);

        $payload = $this->announcementPayload($session, [
            'type' => 'room_change',
            'occurrence_date' => '2026-12-08',
            'start_time' => '18:30',
            'end_time' => '20:00',
            'room_id' => $room->public_id,
        ]);
        $sessionCount = TimetableSession::query()->count();
        $sessionAttributes = $session->getAttributes();

        $this->actingAs($teacher)->postJson('/api/announcements', $payload)
            ->assertCreated()
            ->assertJsonPath('data.status', Announcement::STATUS_PROPOSED)
            ->assertJsonPath('warnings.0.type', 'room')
            ->assertJsonPath('warnings.0.severity', 'warning');

        $this->assertSame($sessionCount, TimetableSession::query()->count());
        $this->assertSame($sessionAttributes, $session->fresh()->getAttributes());
    }

    public function test_coordinator_can_reject_a_proposal_with_a_reason(): void
    {
        [$teacher, $session, $coordinator] = $this->fixture();
        $announcement = $this->actingAs($teacher)->postJson('/api/announcements', $this->announcementPayload($session))
            ->assertCreated()->json('data.id');

        $this->actingAs($coordinator)->postJson('/api/announcements/'.$announcement.'/reject', [
            'rejection_reason' => 'Merci de préciser la nouvelle salle.',
        ])->assertOk()
            ->assertJsonPath('data.status', Announcement::STATUS_REJECTED)
            ->assertJsonPath('data.rejection_reason', 'Merci de préciser la nouvelle salle.');

        $this->getJson('/api/public/announcements')->assertOk()->assertJsonMissing(['id' => $announcement]);
    }

    /** @return array{0: User, 1: TimetableSession, 2: User, 3?: User, 4?: User} */
    private function fixture(bool $shared = false): array
    {
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();
        $track = AnnualTrack::query()->whereHas('program', fn ($query) => $query->where('code', 'GLIN-TA'))->with('program')->firstOrFail();
        $version = $track->publishedVersion()->firstOrFail();
        $session = TimetableSession::query()->where('timetable_version_id', $version->id)->with('room', 'groups')->firstOrFail();
        if ($shared) {
            $foreignTrack = AnnualTrack::query()->whereHas('program', fn ($query) => $query->where('code', 'MCD-TA'))->firstOrFail();
            $foreignGroup = StudentGroup::query()->where('annual_track_id', $foreignTrack->id)->where('kind', 'promotion')->firstOrFail();
            $session->groups()->syncWithoutDetaching([$foreignGroup->id]);
            $session->load('groups.annualTrack.program');
        }

        $departmentId = (int) $track->program->department_id;
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $departmentId);
        $otherDepartmentId = Program::query()->where('code', 'MCD-TA')->value('department_id');
        $otherCoordinator = User::factory()->create();
        $otherCoordinator->assignRole(UserRole::COORDINATOR, (int) $otherDepartmentId);
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();

        return [$teacher, $session, $coordinator, $otherCoordinator, $admin];
    }

    /** @param array<string, mixed> $overrides @return array<string, mixed> */
    private function announcementPayload(TimetableSession $session, array $overrides = []): array
    {
        return $overrides + [
            'session_id' => $session->public_id,
            'type' => 'cancel',
            'occurrence_date' => '2026-12-08',
            'body' => 'La séance est exceptionnellement annulée.',
        ];
    }
}
