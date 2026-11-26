<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ScopedRolesTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_new_account_has_no_role_and_no_role_column(): void
    {
        $user = User::factory()->create();

        $this->assertFalse(Schema::hasColumn('users', 'role'));
        $this->assertCount(0, $user->roles);
        $this->assertTrue($user->active);
    }

    public function test_an_account_without_a_role_has_no_admin_right(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/admin/session')
            ->assertForbidden();
    }

    public function test_admin_role_is_explicit_and_can_be_scoped_to_a_department(): void
    {
        $department = Department::query()->create(['name' => 'Génie Informatique']);
        $admin = User::factory()->create();
        $coordinator = User::factory()->create();

        $admin->assignRole(UserRole::ADMIN);
        $coordinator->assignRole(UserRole::COORDINATOR, $department->id);

        $this->actingAs($admin)
            ->getJson('/api/admin/session')
            ->assertOk();

        $this->actingAs($coordinator)
            ->getJson('/api/admin/session')
            ->assertForbidden();

        $profile = $this->actingAs($coordinator)->getJson('/api/user')->assertOk();

        $profile->assertJsonPath('roles.0.role', UserRole::COORDINATOR);
        $profile->assertJsonPath('roles.0.department_id', $department->id);
        $profile->assertJsonPath('roles.0.department_name', 'Génie Informatique');
        $profile->assertJsonMissingPath('role');
    }

    public function test_local_seeder_creates_a_dev_admin_without_a_default_role(): void
    {
        $this->app->detectEnvironment(fn () => 'local');

        $this->seed();

        $admin = User::query()->where('email', 'admin@univ.local')->first();

        $this->assertNotNull($admin);
        $this->assertTrue($admin->roles()->where('role', UserRole::ADMIN)->exists());
        $this->assertSame(1, $admin->roles()->count());
    }

    public function test_seeder_does_not_create_the_dev_admin_outside_local(): void
    {
        $this->seed();

        $this->assertDatabaseMissing('users', [
            'email' => 'admin@univ.local',
        ]);
    }
}
