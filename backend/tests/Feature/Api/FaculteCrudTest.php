<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\Faculte;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FaculteCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_and_list_facultes(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Admin]);

        $this->actingAs($admin)
            ->postJson('/api/facultes', ['nom' => 'Sciences'])
            ->assertCreated()
            ->assertJsonPath('data.nom', 'Sciences');

        $this->actingAs($admin)
            ->getJson('/api/facultes')
            ->assertOk()
            ->assertJsonFragment(['nom' => 'Sciences']);
    }

    public function test_directeur_cannot_create_faculte(): void
    {
        $directeur = User::factory()->create(['role' => UserRole::Directeur]);

        $this->actingAs($directeur)
            ->postJson('/api/facultes', ['nom' => 'Droit'])
            ->assertForbidden();
    }

    public function test_directeur_can_list_facultes(): void
    {
        Faculte::query()->create(['nom' => 'Médecine']);
        $directeur = User::factory()->create(['role' => UserRole::Directeur]);

        $this->actingAs($directeur)
            ->getJson('/api/facultes')
            ->assertOk()
            ->assertJsonFragment(['nom' => 'Médecine']);
    }
}
