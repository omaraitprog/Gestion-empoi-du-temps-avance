<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class EnseignantImportTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_import_enseignants_csv(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Admin]);

        $csv = "name,email,password\nAlice Martin,alice@univ.local,password\n";
        $file = UploadedFile::fake()->createWithContent('enseignants.csv', $csv);

        $this->actingAs($admin)
            ->post('/api/enseignants/import', ['file' => $file], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('created', 1);

        $this->assertDatabaseHas('users', [
            'email' => 'alice@univ.local',
            'role' => UserRole::Enseignant->value,
        ]);
    }
}
