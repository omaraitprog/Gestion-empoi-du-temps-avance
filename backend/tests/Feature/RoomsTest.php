<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoomsTest extends TestCase
{
    use RefreshDatabase;

    public function test_room_names_are_normalized_and_duplicates_are_rejected(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $this->actingAs($admin)->postJson('/api/admin/references/rooms', [
            'name' => '  Salle 0 - 2 ', 'capacity' => 32, 'type' => 'classroom',
        ])->assertCreated()->assertJsonPath('data.name', 'Salle 0-2');

        $this->actingAs($admin)->postJson('/api/admin/references/rooms', [
            'name' => 'SALLE 0-2', 'capacity' => 32, 'type' => 'classroom',
        ])->assertUnprocessable()->assertJsonValidationErrors('name');
    }

    public function test_room_capacity_cannot_be_negative(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);

        $this->actingAs($admin)->postJson('/api/admin/references/rooms', [
            'name' => 'Salle test', 'capacity' => -1, 'type' => 'classroom',
        ])->assertUnprocessable()->assertJsonValidationErrors('capacity');
    }
}
