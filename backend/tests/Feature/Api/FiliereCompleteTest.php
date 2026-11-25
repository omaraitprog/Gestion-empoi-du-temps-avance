<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\AnneeUniversitaire;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FiliereCompleteTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_saisir_une_filiere_complete_via_api(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Admin]);

        $annee = AnneeUniversitaire::query()->create([
            'libelle' => '2025-2026',
            'date_debut' => '2025-09-01',
            'date_fin' => '2026-07-31',
            'active' => true,
        ]);

        $faculteId = $this->actingAs($admin)
            ->postJson('/api/facultes', ['nom' => 'Sciences'])
            ->assertCreated()
            ->json('data.id');

        $departementId = $this->actingAs($admin)
            ->postJson('/api/departements', ['faculte_id' => $faculteId, 'nom' => 'Informatique'])
            ->assertCreated()
            ->json('data.id');

        $filiereId = $this->actingAs($admin)
            ->postJson('/api/filieres', ['departement_id' => $departementId, 'nom' => 'Informatique'])
            ->assertCreated()
            ->json('data.id');

        $niveauId = $this->actingAs($admin)
            ->postJson('/api/niveaux', ['filiere_id' => $filiereId, 'nom' => 'L1'])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($admin)
            ->postJson('/api/groupes', ['niveau_id' => $niveauId, 'nom' => 'G1', 'effectif' => 30])
            ->assertCreated();

        $semestreId = $this->actingAs($admin)
            ->postJson('/api/semestres', [
                'niveau_id' => $niveauId,
                'annee_universitaire_id' => $annee->id,
                'numero' => 1,
                'date_debut' => '2025-09-15',
                'date_fin' => '2026-01-31',
            ])
            ->assertCreated()
            ->json('data.id');

        $moduleId = $this->actingAs($admin)
            ->postJson('/api/modules', [
                'semestre_id' => $semestreId,
                'code' => 'INF101',
                'intitule' => 'Algorithmique',
            ])
            ->assertCreated()
            ->json('data.id');

        $this->actingAs($admin)
            ->postJson('/api/module-charges', [
                'module_id' => $moduleId,
                'type' => 'cours',
                'volume_total_h' => 21,
                'heures_par_semaine' => 1.75,
                'creneaux_par_semaine' => 1,
                'necessite_groupes' => false,
            ])
            ->assertCreated();

        $this->actingAs($admin)
            ->postJson('/api/salles', ['nom' => 'A101', 'type' => 'cours', 'capacite' => 40])
            ->assertCreated();

        $this->assertDatabaseHas('filieres', ['nom' => 'Informatique']);
        $this->assertDatabaseHas('modules', ['code' => 'INF101']);
        $this->assertDatabaseHas('module_charges', ['module_id' => $moduleId, 'type' => 'cours']);
    }
}
