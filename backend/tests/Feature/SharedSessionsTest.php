<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SharedSessionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_admin_can_create_a_cross_department_shared_session_and_it_appears_once_in_each_view(): void
    {
        [$ownerTrack, $otherTrack, $version, $payload, $teacher, $groups] = $this->sharedSessionData();
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $response = $this->actingAs($admin)->postJson('/api/sessions', $payload)
            ->assertCreated()
            ->assertJsonPath('data.owner_offering', 'GLIN-TA');
        $sessionId = $response->json('data.id');
        $session = TimetableSession::query()->where('public_id', $sessionId)->firstOrFail();

        $this->assertDatabaseCount('timetable_sessions', 9);
        $this->assertDatabaseCount('timetable_session_group', 10);
        $this->assertSame(2, $session->groups()->count());

        $mcdViewBeforePublication = $this->getJson('/api/public/timetable?offering='.$otherTrack->public_id.'&from=2026-12-01&to=2026-12-01')
            ->assertOk()
            ->json('occurrences');
        $this->assertFalse(collect($mcdViewBeforePublication)->contains('id', $sessionId));

        // Publishing the owner version makes the same row visible from the linked track.
        TimetableVersion::query()
            ->where('annual_track_id', $ownerTrack->id)
            ->where('id', '!=', $version->id)
            ->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->update(['status' => TimetableVersion::STATUS_ARCHIVED]);
        $version->update([
            'status' => TimetableVersion::STATUS_PUBLISHED,
            'effective_from' => '2026-11-01',
        ]);

        $views = [
            '/api/public/timetable?offering='.$ownerTrack->public_id.'&from=2026-12-01&to=2026-12-01',
            '/api/public/timetable?offering='.$otherTrack->public_id.'&from=2026-12-01&to=2026-12-01',
            '/api/public/timetable?group='.$groups[0]->public_id.'&from=2026-12-01&to=2026-12-01',
            '/api/public/timetable?group='.$groups[1]->public_id.'&from=2026-12-01&to=2026-12-01',
            '/api/public/timetable?teacher='.$teacher->public_id.'&from=2026-12-01&to=2026-12-01',
            '/api/public/timetable?room='.Room::query()->where('name', 'Amphi 1')->firstOrFail()->public_id.'&from=2026-12-01&to=2026-12-01',
        ];

        foreach ($views as $url) {
            $occurrences = $this->getJson($url)->assertOk()->json('occurrences');
            $sharedOccurrences = collect($occurrences)->where('id', $sessionId);
            $this->assertCount(1, $sharedOccurrences, "Expected one shared occurrence in {$url}");
        }
    }

    public function test_coordinator_cannot_create_or_modify_a_session_shared_across_departments(): void
    {
        [$ownerTrack, , , $payload] = $this->sharedSessionData();
        $departmentId = Program::query()->where('id', $ownerTrack->program_id)->value('department_id');
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $departmentId);

        $this->actingAs($coordinator)->postJson('/api/sessions', $payload)->assertForbidden();

        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);
        $session = $this->actingAs($admin)->postJson('/api/sessions', $payload)->assertCreated()->json('data.id');

        $this->actingAs($coordinator)
            ->patchJson('/api/sessions/'.$session, $payload)
            ->assertForbidden();
    }

    public function test_coordinator_can_create_a_session_for_groups_in_their_own_department(): void
    {
        [$ownerTrack, , , $payload] = $this->sharedSessionData();
        $departmentId = Program::query()->where('id', $ownerTrack->program_id)->value('department_id');
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $departmentId);
        $payload['group_ids'] = [$payload['group_ids'][0]];

        $this->actingAs($coordinator)->postJson('/api/sessions', $payload)
            ->assertCreated()
            ->assertJsonCount(1, 'data.groups');
    }

    /** @return array{0: AnnualTrack, 1: AnnualTrack, 2: TimetableVersion, 3: array<string, mixed>, 4: User, 5: array{0: StudentGroup, 1: StudentGroup}} */
    private function sharedSessionData(): array
    {
        $ownerTrack = $this->track('GLIN-TA');
        $otherTrack = $this->track('MCD-TA');
        $version = TimetableVersion::query()->create([
            'annual_track_id' => $ownerTrack->id,
            'number' => 2,
            'status' => TimetableVersion::STATUS_DRAFT,
            'effective_from' => '2026-11-01',
            'created_by' => User::query()->where('email', 'admin@univ.local')->value('id'),
        ]);
        $groups = [
            StudentGroup::query()->where('annual_track_id', $ownerTrack->id)->where('kind', 'promotion')->firstOrFail(),
            StudentGroup::query()->where('annual_track_id', $otherTrack->id)->where('kind', 'promotion')->firstOrFail(),
        ];
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();
        $module = Module::query()->whereHas('annualTracks', fn ($query) => $query->where('annual_tracks.id', $ownerTrack->id))->firstOrFail();
        $room = Room::query()->where('name', 'Amphi 1')->firstOrFail();

        return [
            $ownerTrack,
            $otherTrack,
            $version,
            [
                'version_id' => $version->public_id,
                'module_id' => $module->public_id,
                'type' => 'Cours',
                'category' => TimetableSession::CATEGORY_REGULAR,
                'kind' => TimetableSession::KIND_RECURRING,
                'day_of_week' => 2,
                'start_time' => '13:00',
                'end_time' => '14:30',
                'valid_from' => '2026-09-01',
                'valid_to' => '2027-06-30',
                'mode' => TimetableSession::MODE_ONSITE,
                'room_id' => $room->public_id,
                'group_ids' => collect($groups)->map(fn (StudentGroup $group) => $group->public_id)->all(),
                'teacher_ids' => [$teacher->public_id],
            ],
            $teacher,
            $groups,
        ];
    }

    private function track(string $code): AnnualTrack
    {
        $program = Program::query()->where('code', $code)->firstOrFail();

        return AnnualTrack::query()->where('program_id', $program->id)->firstOrFail();
    }
}
