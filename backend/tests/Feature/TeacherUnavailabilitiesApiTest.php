<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Module;
use App\Models\TeacherUnavailability;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\PilotDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TeacherUnavailabilitiesApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PilotDataSeeder::class);
    }

    public function test_teacher_can_create_update_and_delete_an_own_weekly_unavailability(): void
    {
        $teacher = $this->teacher('enseignant01@uiz.ac.ma');
        $payload = [
            'kind' => 'weekly',
            'weekday' => 1,
            'start_time' => '10:00',
            'end_time' => '11:00',
            'note' => 'Rendez-vous régulier',
        ];

        $created = $this->actingAs($teacher)->postJson('/api/teacher-unavailabilities', $payload)
            ->assertCreated()
            ->assertJsonPath('data.kind', 'weekly')
            ->assertJsonPath('data.weekday', 1)
            ->assertJsonPath('data.date', null);

        $id = $created->json('data.id');
        $item = TeacherUnavailability::query()->where('public_id', $id)->firstOrFail();

        $this->patchJson('/api/teacher-unavailabilities/'.$item->public_id, [
            ...$payload,
            'start_time' => '11:00',
            'end_time' => '12:00',
        ])->assertOk()->assertJsonPath('data.start_time', '11:00');

        $this->deleteJson('/api/teacher-unavailabilities/'.$item->public_id)->assertNoContent();
        $this->assertDatabaseMissing('teacher_unavailabilities', ['id' => $item->id]);
    }

    public function test_creation_returns_overlapping_sessions_without_blocking_the_save(): void
    {
        $teacher = $this->teacher('enseignant01@uiz.ac.ma');
        $session = $this->createSession($teacher, [
            'kind' => TimetableSession::KIND_RECURRING,
            'day_of_week' => 1,
            'start_time' => '09:30',
            'end_time' => '10:30',
            'valid_from' => '2026-09-01',
            'valid_to' => '2027-06-30',
        ]);

        $this->actingAs($teacher)->postJson('/api/teacher-unavailabilities', [
            'kind' => 'weekly',
            'weekday' => 1,
            'start_time' => '10:00',
            'end_time' => '11:00',
        ])->assertCreated()
            ->assertJsonPath('data.overlapping_sessions.0.public_id', $session->public_id);
        $this->assertDatabaseHas('teacher_unavailabilities', [
            'user_id' => $teacher->id,
            'kind' => 'weekly',
            'weekday' => 1,
        ]);
    }

    public function test_dated_unavailability_detects_a_recurring_session_on_that_date(): void
    {
        $teacher = $this->teacher('enseignant01@uiz.ac.ma');
        $session = $this->createSession($teacher, [
            'kind' => TimetableSession::KIND_RECURRING,
            'day_of_week' => 1,
            'start_time' => '09:00',
            'end_time' => '10:00',
            'valid_from' => '2026-09-01',
            'valid_to' => '2027-06-30',
        ]);

        $this->actingAs($teacher)->postJson('/api/teacher-unavailabilities', [
            'kind' => 'dated',
            'date' => '2026-11-30', // Monday
            'start_time' => '09:30',
            'end_time' => '10:30',
        ])->assertCreated()
            ->assertJsonPath('data.overlapping_sessions.0.public_id', $session->public_id);
    }

    public function test_dated_unavailability_detects_a_one_off_session_on_the_same_date(): void
    {
        $teacher = $this->teacher('enseignant01@uiz.ac.ma');
        $session = $this->createSession($teacher, [
            'category' => TimetableSession::CATEGORY_DS,
            'kind' => TimetableSession::KIND_ONE_OFF,
            'day_of_week' => null,
            'event_date' => '2026-11-30',
            'valid_from' => null,
            'valid_to' => null,
            'start_time' => '09:30',
            'end_time' => '10:30',
        ]);

        $this->actingAs($teacher)->postJson('/api/teacher-unavailabilities', [
            'kind' => 'dated',
            'date' => '2026-11-30',
            'start_time' => '10:00',
            'end_time' => '11:00',
        ])->assertCreated()
            ->assertJsonPath('data.weekday', null)
            ->assertJsonPath('data.overlapping_sessions.0.public_id', $session->public_id);
    }

    public function test_teacher_cannot_update_or_delete_another_teachers_unavailability(): void
    {
        $owner = $this->teacher('enseignant01@uiz.ac.ma');
        $other = $this->teacher('enseignant02@uiz.ac.ma');
        $item = TeacherUnavailability::query()->create([
            'user_id' => $owner->id,
            'kind' => 'weekly',
            'weekday' => 2,
            'start_time' => '08:00',
            'end_time' => '09:00',
        ]);

        $this->actingAs($other)->patchJson('/api/teacher-unavailabilities/'.$item->public_id, [
            'kind' => 'weekly',
            'weekday' => 3,
            'start_time' => '10:00',
            'end_time' => '11:00',
        ])->assertNotFound();

        $this->deleteJson('/api/teacher-unavailabilities/'.$item->public_id)->assertNotFound();

        $this->assertDatabaseHas('teacher_unavailabilities', [
            'id' => $item->id,
            'user_id' => $owner->id,
            'weekday' => 2,
            'start_time' => '08:00',
        ]);
    }

    public function test_coordinator_sees_only_teachers_in_their_department_and_admin_sees_all(): void
    {
        $giTeacher = $this->teacher('enseignant01@uiz.ac.ma');
        $otherDepartmentTeacher = $this->teacher('enseignant02@uiz.ac.ma');
        $giDepartment = Department::query()->where('name', 'Génie Informatique')->firstOrFail();
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $giDepartment->id);

        $giItem = $this->createUnavailability($giTeacher);
        $otherItem = $this->createUnavailability($otherDepartmentTeacher);

        $this->actingAs($coordinator)->getJson('/api/teacher-unavailabilities')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonFragment(['id' => $giItem->public_id])
            ->assertJsonMissing(['id' => $otherItem->public_id]);

        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $this->actingAs($admin)->getJson('/api/teacher-unavailabilities')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['id' => $giItem->public_id])
            ->assertJsonFragment(['id' => $otherItem->public_id]);
    }

    public function test_students_cannot_use_the_unavailability_api_and_invalid_ranges_are_rejected(): void
    {
        $student = User::factory()->create();
        $student->assignRole(UserRole::STUDENT);

        $this->actingAs($student)->getJson('/api/teacher-unavailabilities')->assertForbidden();
        $this->postJson('/api/teacher-unavailabilities', [
            'kind' => 'weekly',
            'weekday' => 1,
            'start_time' => '11:00',
            'end_time' => '10:00',
        ])->assertForbidden();

        $teacher = $this->teacher('enseignant01@uiz.ac.ma');
        $this->actingAs($teacher)->postJson('/api/teacher-unavailabilities', [
            'kind' => 'weekly',
            'weekday' => 1,
            'start_time' => '11:00',
            'end_time' => '10:00',
        ])->assertUnprocessable()->assertJsonValidationErrors('end_time');
    }

    private function teacher(string $email): User
    {
        return User::query()->where('email', $email)->firstOrFail();
    }

    private function createUnavailability(User $teacher): TeacherUnavailability
    {
        return $teacher->teacherUnavailabilities()->create([
            'kind' => 'weekly',
            'weekday' => 1,
            'start_time' => '12:00',
            'end_time' => '13:00',
        ]);
    }

    /** @param array<string, mixed> $overrides */
    private function createSession(User $teacher, array $overrides = []): TimetableSession
    {
        $track = AnnualTrack::query()->whereHas('program', fn ($query) => $query->where('code', 'GLIN'))->firstOrFail();
        $module = Module::query()->whereHas('annualTracks', fn ($query) => $query->where('annual_tracks.id', $track->id))->firstOrFail();
        $version = TimetableVersion::query()->create([
            'annual_track_id' => $track->id,
            'number' => 20 + TimetableVersion::query()->count(),
            'status' => TimetableVersion::STATUS_DRAFT,
            'created_by' => $teacher->id,
        ]);
        $session = $version->sessions()->create($overrides + [
            'module_id' => $module->id,
            'type' => 'Cours',
            'category' => TimetableSession::CATEGORY_REGULAR,
            'kind' => TimetableSession::KIND_RECURRING,
            'day_of_week' => 1,
            'start_time' => '08:30',
            'end_time' => '10:15',
            'valid_from' => '2026-09-01',
            'valid_to' => '2027-06-30',
            'mode' => TimetableSession::MODE_ONSITE,
        ]);
        $session->teachers()->attach($teacher->id);

        return $session;
    }
}
