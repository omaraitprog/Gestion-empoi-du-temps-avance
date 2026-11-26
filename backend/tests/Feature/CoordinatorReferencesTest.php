<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Program;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Tests\TestCase;

class CoordinatorReferencesTest extends TestCase
{
    use RefreshDatabase;

    public function test_coordinator_role_requires_a_department(): void
    {
        $this->expectException(InvalidArgumentException::class);
        User::factory()->create()->assignRole(UserRole::COORDINATOR);
    }

    public function test_coordinator_only_reads_its_department_references(): void
    {
        $department = Department::create(['name' => 'Génie Informatique']);
        $program = Program::create(['department_id' => $department->id, 'code' => 'GLIN', 'name' => 'GLIN']);
        $year = AcademicYear::create(['label' => '2026-2027']);
        $track = AnnualTrack::create(['program_id' => $program->id, 'academic_year_id' => $year->id, 'semester' => 5, 'regime' => 'initial']);
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, $department->id);

        $this->actingAs($coordinator)->getJson('/api/coordinator/references')
            ->assertOk()->assertJsonCount(1, 'departments')->assertJsonPath('annual_tracks.0.id', $track->id);
        $this->actingAs($coordinator)->postJson('/api/admin/references/departments', ['name' => 'Interdit'])
            ->assertForbidden();
    }
}
