<?php

namespace Tests\Feature;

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
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CalendarPeriodsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_admin_manages_global_evaluation_periods_and_coordinator_only_own_defense_periods(): void
    {
        [$admin, $coordinator, $departmentId, $otherCoordinator] = $this->actors();
        $ds = $this->actingAs($admin)->postJson('/api/calendar-periods', [
            'type' => CalendarPeriod::TYPE_DS,
            'label' => 'DS semestre 2',
            'start_date' => '2027-05-10',
            'end_date' => '2027-05-16',
        ])->assertCreated()->assertJsonPath('data.department_id', null)->json('data.id');

        $this->actingAs($coordinator)->postJson('/api/calendar-periods', [
            'type' => CalendarPeriod::TYPE_RETAKE,
            'label' => 'Rattrapage interdit',
            'start_date' => '2027-05-17',
            'end_date' => '2027-05-23',
        ])->assertForbidden();

        $this->actingAs($admin)->patchJson('/api/calendar-periods/'.$ds, ['label' => 'DS semestre 2 modifié'])
            ->assertOk()->assertJsonPath('data.label', 'DS semestre 2 modifié');

        $defense = $this->actingAs($coordinator)->postJson('/api/calendar-periods', [
            'type' => CalendarPeriod::TYPE_DEFENSE,
            'label' => 'Soutenances GI',
            'start_date' => '2027-06-01',
            'end_date' => '2027-06-05',
            'department_id' => $departmentId,
        ])->assertCreated()->json('data.id');

        $this->actingAs($otherCoordinator)->patchJson('/api/calendar-periods/'.$defense, [
            'type' => CalendarPeriod::TYPE_DEFENSE,
            'label' => 'Tentative hors département',
            'start_date' => '2027-06-01',
            'end_date' => '2027-06-05',
            'department_id' => Program::query()->where('code', 'MCD-TA')->value('department_id'),
        ])->assertForbidden();

        $this->actingAs($admin)->deleteJson('/api/calendar-periods/'.$ds)->assertNoContent();
        $this->assertDatabaseMissing('calendar_periods', ['public_id' => $ds]);
    }

    public function test_defense_reservation_is_public_without_jury_planning(): void
    {
        [, $coordinator, $departmentId] = $this->actors();
        $periodId = $this->actingAs($coordinator)->postJson('/api/calendar-periods', [
            'type' => CalendarPeriod::TYPE_DEFENSE,
            'label' => 'Soutenances GLIN',
            'start_date' => '2027-06-01',
            'end_date' => '2027-06-05',
            'department_id' => $departmentId,
        ])->assertCreated()->json('data.id');

        $period = collect($this->getJson('/api/public/exams')->assertOk()->json('periods'))->firstWhere('id', $periodId);
        $this->assertNotNull($period);
        $this->assertSame(CalendarPeriod::TYPE_DEFENSE, $period['type']);
        $this->assertSame('Génie Informatique', $period['department']);
        $this->assertArrayNotHasKey('jury', $period);
    }

    public function test_ds_sessions_are_punctual_and_room_conflicts_are_refused(): void
    {
        [$admin] = $this->actors();
        $track = AnnualTrack::query()->whereHas('program', fn ($query) => $query->where('code', 'GLIN-TA'))->firstOrFail();
        $version = TimetableVersion::query()->create([
            'annual_track_id' => $track->id,
            'number' => 2,
            'status' => TimetableVersion::STATUS_DRAFT,
            'created_by' => $admin->id,
        ]);
        $group = StudentGroup::query()->where('annual_track_id', $track->id)->where('kind', 'promotion')->firstOrFail();
        $module = Module::query()->whereHas('annualTracks', fn ($query) => $query->where('annual_tracks.id', $track->id))->firstOrFail();
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();
        $room = Room::query()->where('name', 'Salle 102')->firstOrFail();
        $payload = [
            'version_id' => $version->public_id,
            'module_id' => $module->public_id,
            'type' => 'DS',
            'category' => TimetableSession::CATEGORY_DS,
            'kind' => TimetableSession::KIND_RECURRING,
            'day_of_week' => 2,
            'start_time' => '13:00',
            'end_time' => '15:00',
            'valid_from' => '2027-05-01',
            'mode' => TimetableSession::MODE_ONSITE,
            'room_id' => $room->public_id,
            'group_ids' => [$group->public_id],
            'teacher_ids' => [$teacher->public_id],
        ];

        $this->actingAs($admin)->postJson('/api/sessions', $payload)->assertUnprocessable();

        $payload['kind'] = TimetableSession::KIND_ONE_OFF;
        unset($payload['day_of_week'], $payload['valid_from']);
        $payload['event_date'] = '2027-05-11';
        $payload['start_time'] = '13:00';
        $payload['end_time'] = '15:00';
        $this->actingAs($admin)->postJson('/api/sessions', $payload)->assertCreated();
        $this->actingAs($admin)->postJson('/api/sessions', $payload)
            ->assertStatus(409)
            ->assertJsonFragment(['type' => 'room']);
    }

    /** @return array{0: User, 1: User, 2: int, 3: User} */
    private function actors(): array
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $giDepartment = (int) Program::query()->where('code', 'GLIN-TA')->value('department_id');
        $tmDepartment = (int) Program::query()->where('code', 'MCD-TA')->value('department_id');
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $giDepartment);
        $otherCoordinator = User::factory()->create();
        $otherCoordinator->assignRole(UserRole::COORDINATOR, $tmDepartment);

        return [$admin, $coordinator, $giDepartment, $otherCoordinator];
    }
}
