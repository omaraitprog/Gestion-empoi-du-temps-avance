<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ModuleTeacherAssignmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_assign_teachers_to_a_module(): void
    {
        [$admin, $track, $teacher] = $this->baseFixture();

        $this->actingAs($admin)->postJson('/api/admin/references/modules', [
            'code' => 'GLIN501',
            'title' => 'Bases de données',
            'annual_track_ids' => [$track->id],
            'teacher_ids' => [$teacher->id],
        ])->assertCreated()->assertJsonPath('data.teachers.0.id', $teacher->id);
    }

    public function test_session_rejects_a_teacher_who_is_not_assigned_to_the_module(): void
    {
        [$admin, $track, $assigned, $module, $group, $room] = $this->sessionFixture();
        $other = User::factory()->create(['email' => 'enseignant99@uiz.ac.ma']);
        $other->assignRole(UserRole::TEACHER, $track->program->department_id);

        $version = TimetableVersion::query()->create([
            'annual_track_id' => $track->id,
            'number' => 1,
            'status' => TimetableVersion::STATUS_DRAFT,
            'effective_from' => '2026-09-15',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)->postJson('/api/sessions', [
            'version_id' => $version->public_id,
            'module_id' => $module->public_id,
            'type' => 'Cours',
            'category' => 'regular',
            'kind' => 'one_off',
            'event_date' => '2026-10-06',
            'start_time' => '08:30',
            'end_time' => '10:15',
            'mode' => 'onsite',
            'room_id' => $room->public_id,
            'group_ids' => [$group->public_id],
            'teacher_ids' => [$other->public_id],
        ])->assertUnprocessable()->assertJsonValidationErrors(['teacher_ids']);

        $this->actingAs($admin)->postJson('/api/sessions', [
            'version_id' => $version->public_id,
            'module_id' => $module->public_id,
            'type' => 'Cours',
            'category' => 'regular',
            'kind' => 'one_off',
            'event_date' => '2026-10-06',
            'start_time' => '08:30',
            'end_time' => '10:15',
            'mode' => 'onsite',
            'room_id' => $room->public_id,
            'group_ids' => [$group->public_id],
            'teacher_ids' => [$assigned->public_id],
        ])->assertCreated();
    }

    /** @return array{0: User, 1: AnnualTrack, 2: User} */
    private function baseFixture(): array
    {
        $department = Department::create(['name' => 'Génie Informatique']);
        $program = Program::create(['department_id' => $department->id, 'code' => 'GLIN', 'name' => 'GLIN']);
        $year = AcademicYear::create(['label' => '2026-2027']);
        $track = AnnualTrack::create([
            'program_id' => $program->id,
            'academic_year_id' => $year->id,
            'semester' => 5,
            'regime' => 'initial',
        ]);
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);
        $teacher = User::factory()->create(['email' => 'enseignant01@uiz.ac.ma']);
        $teacher->assignRole(UserRole::TEACHER, $department->id);

        return [$admin, $track->load('program'), $teacher];
    }

    /** @return array{0: User, 1: AnnualTrack, 2: User, 3: Module, 4: StudentGroup, 5: Room} */
    private function sessionFixture(): array
    {
        [$admin, $track, $teacher] = $this->baseFixture();
        $module = Module::create(['code' => 'GLIN501', 'title' => 'Bases de données', 'active' => true]);
        $module->annualTracks()->sync([$track->id]);
        $module->teachers()->sync([$teacher->id]);
        $group = StudentGroup::create([
            'annual_track_id' => $track->id,
            'name' => 'GLIN',
            'kind' => 'promotion',
            'size' => 30,
            'active' => true,
        ]);
        $room = Room::create(['name' => 'Salle 101', 'capacity' => 40, 'type' => 'classroom', 'active' => true]);

        return [$admin, $track, $teacher, $module, $group, $room];
    }
}
