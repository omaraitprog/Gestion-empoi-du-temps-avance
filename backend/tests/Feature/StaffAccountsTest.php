<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class StaffAccountsTest extends TestCase
{
    use RefreshDatabase;

    public function test_disabling_staff_invalidates_existing_sessions_and_account_can_be_edited(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);
        $teacher = User::factory()->create(['email' => 'teacher@uiz.ac.ma']);
        $teacher->assignRole(UserRole::TEACHER);
        DB::table('sessions')->insert([
            'id' => 'teacher-session', 'user_id' => $teacher->id, 'payload' => 'test', 'last_activity' => time(),
        ]);

        $this->actingAs($admin)->patchJson("/api/admin/staff/{$teacher->id}", [
            'name' => 'Enseignant mis à jour', 'active' => false,
        ])->assertOk()->assertJsonPath('data.name', 'Enseignant mis à jour');

        $this->assertDatabaseMissing('sessions', ['id' => 'teacher-session']);
        $this->assertFalse($teacher->fresh()->active);
    }

    public function test_a_deactivated_account_cannot_log_in(): void
    {
        $user = User::factory()->create(['email' => 'enseignant@uiz.ac.ma', 'active' => false]);

        $this->postJson('/login', ['email' => $user->email, 'password' => 'password'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertGuest();
    }

    public function test_staff_creation_requires_uiz_email_and_coordinator_department(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $this->actingAs($admin)->postJson('/api/admin/staff', [
            'name' => 'Test', 'email' => 'test@example.com', 'password' => 'long-password-value', 'role' => 'teacher',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->actingAs($admin)->postJson('/api/admin/staff', [
            'name' => 'Test', 'email' => 'test@uiz.ac.ma', 'password' => 'long-password-value', 'role' => 'coordinator',
        ])->assertUnprocessable()->assertJsonValidationErrors('department_id');
    }
}
