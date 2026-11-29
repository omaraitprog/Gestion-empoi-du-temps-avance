<?php

namespace Tests\Feature\Api;

use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Program;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FaculteCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_and_list_current_department_references(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $departmentId = $this->actingAs($admin)
            ->postJson('/api/admin/references/departments', ['name' => 'Génie Informatique'])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($admin)
            ->postJson('/api/admin/references/programs', [
                'department_id' => $departmentId,
                'code' => 'GLIN',
                'name' => 'Génie Informatique',
            ])
            ->assertCreated();

        $this->actingAs($admin)
            ->getJson('/api/admin/references')
            ->assertOk()
            ->assertJsonFragment(['name' => 'Génie Informatique'])
            ->assertJsonFragment(['code' => 'GLIN']);
    }

    public function test_coordinator_cannot_manage_administrative_references(): void
    {
        $department = Department::query()->create(['name' => 'Génie Informatique']);
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $department->id);

        $this->actingAs($coordinator)
            ->postJson('/api/admin/references/departments', ['name' => 'Droit'])
            ->assertForbidden();

        $this->actingAs($coordinator)
            ->getJson('/api/admin/references')
            ->assertForbidden();
    }

    public function test_coordinator_reads_references_only_for_assigned_department(): void
    {
        $department = Department::query()->create(['name' => 'Génie Informatique']);
        $foreignDepartment = Department::query()->create(['name' => 'Techniques de Management']);
        $program = Program::query()->create([
            'department_id' => $department->id,
            'code' => 'GLIN',
            'name' => 'Génie Informatique',
        ]);
        $foreignProgram = Program::query()->create([
            'department_id' => $foreignDepartment->id,
            'code' => 'TM',
            'name' => 'Techniques de Management',
        ]);
        $year = AcademicYear::query()->create(['label' => '2026-2027']);
        AnnualTrack::query()->create([
            'program_id' => $program->id,
            'academic_year_id' => $year->id,
            'semester' => 5,
            'regime' => 'initial',
        ]);
        AnnualTrack::query()->create([
            'program_id' => $foreignProgram->id,
            'academic_year_id' => $year->id,
            'semester' => 5,
            'regime' => 'initial',
        ]);
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $department->id);

        $this->actingAs($coordinator)
            ->getJson('/api/coordinator/references')
            ->assertOk()
            ->assertJsonCount(1, 'departments')
            ->assertJsonPath('departments.0.name', 'Génie Informatique')
            ->assertJsonCount(1, 'programs')
            ->assertJsonPath('programs.0.code', 'GLIN')
            ->assertJsonMissing(['code' => 'TM']);
    }
}
