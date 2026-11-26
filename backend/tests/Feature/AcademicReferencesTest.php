<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AcademicReferencesTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_an_annual_track_and_duplicate_identity_is_refused(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);
        $this->actingAs($admin);

        $departmentId = $this->postJson('/api/admin/references/departments', ['name' => 'Génie Informatique'])
            ->assertCreated()->json('data.id');
        $programId = $this->postJson('/api/admin/references/programs', [
            'department_id' => $departmentId, 'code' => 'GLIN', 'name' => 'Génie Informatique',
        ])->assertCreated()->json('data.id');
        $yearId = $this->postJson('/api/admin/references/academic-years', [
            'label' => '2026-2027', 'starts_on' => '2026-09-01', 'ends_on' => '2027-07-31',
        ])->assertCreated()->json('data.id');

        $payload = [
            'program_id' => $programId, 'academic_year_id' => $yearId, 'semester' => 5, 'regime' => 'initial',
        ];
        $this->postJson('/api/admin/references/annual-tracks', $payload)->assertCreated();
        $this->postJson('/api/admin/references/annual-tracks', $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('semester');

        $this->getJson('/api/admin/references')->assertOk()
            ->assertJsonPath('annual_tracks.0.program.code', 'GLIN')
            ->assertJsonPath('annual_tracks.0.semester', 5);
    }

    public function test_reference_crud_is_reserved_to_administrators(): void
    {
        $teacher = User::factory()->create();
        $teacher->assignRole(UserRole::TEACHER);

        $this->actingAs($teacher)->getJson('/api/admin/references')->assertForbidden();
        $this->actingAs($teacher)->postJson('/api/admin/references/departments', ['name' => 'Interdit'])->assertForbidden();
    }
}
