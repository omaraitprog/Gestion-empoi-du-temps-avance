<?php

namespace Tests\Feature\Api;

use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FiliereCompleteTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_a_current_annual_track_with_groups_and_modules_via_api(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);
        $this->actingAs($admin);

        $departmentId = $this->postJson('/api/admin/references/departments', [
            'name' => 'Génie Informatique',
        ])->assertCreated()->json('data.id');
        $programId = $this->postJson('/api/admin/references/programs', [
            'department_id' => $departmentId,
            'code' => 'GLIN',
            'name' => 'Génie Informatique',
        ])->assertCreated()->json('data.id');
        $yearId = $this->postJson('/api/admin/references/academic-years', [
            'label' => '2026-2027',
            'starts_on' => '2026-09-01',
            'ends_on' => '2027-07-31',
        ])->assertCreated()->json('data.id');
        $trackId = $this->postJson('/api/admin/references/annual-tracks', [
            'program_id' => $programId,
            'academic_year_id' => $yearId,
            'semester' => 5,
            'regime' => 'initial',
        ])->assertCreated()->json('data.id');

        $promotionId = $this->postJson('/api/admin/references/groups', [
            'annual_track_id' => $trackId,
            'name' => 'GLIN5',
            'kind' => 'promotion',
            'size' => 60,
        ])->assertCreated()->json('data.id');
        $sectionId = $this->postJson('/api/admin/references/groups', [
            'annual_track_id' => $trackId,
            'parent_id' => $promotionId,
            'name' => 'Section 1',
            'kind' => 'section',
            'size' => 30,
        ])->assertCreated()->json('data.id');
        $this->postJson('/api/admin/references/groups', [
            'annual_track_id' => $trackId,
            'parent_id' => $sectionId,
            'name' => 'G1',
            'kind' => 'td',
            'size' => 30,
        ])->assertCreated();

        $this->postJson('/api/admin/references/modules', [
            'code' => 'INF501',
            'title' => 'Algorithmique avancée',
            'annual_track_ids' => [$trackId],
        ])->assertCreated();

        $this->getJson('/api/admin/references')
            ->assertOk()
            ->assertJsonPath('annual_tracks.0.program.code', 'GLIN')
            ->assertJsonPath('annual_tracks.0.semester', 5);
        $this->getJson('/api/admin/references/groups')
            ->assertOk()
            ->assertJsonFragment(['name' => 'G1', 'kind' => 'td']);
        $this->getJson('/api/admin/references/modules')
            ->assertOk()
            ->assertJsonFragment(['code' => 'INF501', 'title' => 'Algorithmique avancée']);
    }
}
