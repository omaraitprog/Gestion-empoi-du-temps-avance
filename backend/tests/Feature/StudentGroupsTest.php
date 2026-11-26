<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Program;
use App\Models\StudentGroup;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentGroupsTest extends TestCase
{
    use RefreshDatabase;

    public function test_cycles_and_parents_from_another_track_are_rejected(): void
    {
        [$track, $otherTrack] = $this->tracks();
        $promotion = StudentGroup::create(['annual_track_id' => $track->id, 'name' => 'Promotion', 'kind' => 'promotion']);
        $section = StudentGroup::create(['annual_track_id' => $track->id, 'parent_id' => $promotion->id, 'name' => 'Section', 'kind' => 'section']);
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $this->actingAs($admin)->patchJson("/api/admin/references/groups/{$promotion->id}", [
            'parent_id' => $section->id,
        ])->assertUnprocessable()->assertJsonValidationErrors('parent_id');

        $foreignParent = StudentGroup::create(['annual_track_id' => $otherTrack->id, 'name' => 'Autre promotion', 'kind' => 'promotion']);
        $this->actingAs($admin)->postJson('/api/admin/references/groups', [
            'annual_track_id' => $track->id, 'parent_id' => $foreignParent->id,
            'name' => 'Section invalide', 'kind' => 'section',
        ])->assertUnprocessable()->assertJsonValidationErrors('parent_id');
    }

    /** @return array{AnnualTrack, AnnualTrack} */
    private function tracks(): array
    {
        $department = Department::create(['name' => 'Génie Informatique']);
        $program = Program::create(['department_id' => $department->id, 'code' => 'GLIN', 'name' => 'GLIN']);
        $otherDepartment = Department::create(['name' => 'Génie Électrique']);
        $otherProgram = Program::create(['department_id' => $otherDepartment->id, 'code' => 'GE', 'name' => 'GE']);
        $year = AcademicYear::create(['label' => '2026-2027']);

        return [
            AnnualTrack::create(['program_id' => $program->id, 'academic_year_id' => $year->id, 'semester' => 5, 'regime' => 'initial']),
            AnnualTrack::create(['program_id' => $otherProgram->id, 'academic_year_id' => $year->id, 'semester' => 5, 'regime' => 'initial']),
        ];
    }
}
