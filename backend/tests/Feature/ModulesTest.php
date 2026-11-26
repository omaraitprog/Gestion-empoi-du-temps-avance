<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Program;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ModulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_module_can_be_assigned_to_an_annual_track(): void
    {
        $department = Department::create(['name' => 'Génie Informatique']);
        $program = Program::create(['department_id' => $department->id, 'code' => 'GLIN', 'name' => 'GLIN']);
        $year = AcademicYear::create(['label' => '2026-2027']);
        $track = AnnualTrack::create(['program_id' => $program->id, 'academic_year_id' => $year->id, 'semester' => 5, 'regime' => 'initial']);
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $this->actingAs($admin)->postJson('/api/admin/references/modules', [
            'code' => 'GLIN501', 'title' => 'Bases de données', 'annual_track_ids' => [$track->id],
        ])->assertCreated()->assertJsonPath('data.annual_tracks.0.id', $track->id);
    }
}
