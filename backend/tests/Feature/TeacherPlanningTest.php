<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TeacherPlanningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_teacher_can_read_own_published_planning(): void
    {
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();

        $response = $this->actingAs($teacher)
            ->getJson('/api/teacher/planning?from=2026-11-30&to=2026-12-06')
            ->assertOk()
            ->assertJsonPath('teacher.id', $teacher->public_id)
            ->assertJsonStructure(['from', 'to', 'teacher', 'sessions', 'occurrences']);

        $this->assertNotEmpty($response->json('sessions'));
        $this->assertNotEmpty($response->json('occurrences'));
    }

    public function test_admin_without_teacher_role_is_forbidden(): void
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();

        $this->actingAs($admin)
            ->getJson('/api/teacher/planning?from=2026-11-30&to=2026-12-06')
            ->assertForbidden();
    }
}
