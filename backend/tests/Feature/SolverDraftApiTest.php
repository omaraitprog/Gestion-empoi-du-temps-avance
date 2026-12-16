<?php

namespace Tests\Feature;

use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use App\Services\Solver\SolverRunner;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class SolverDraftApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_admin_can_generate_drafts_for_multiple_programs(): void
    {
        $this->mockRunnerOptimal();

        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $before = TimetableVersion::query()->where('status', TimetableVersion::STATUS_DRAFT)->count();

        $response = $this->actingAs($admin)->postJson('/api/admin/solver/drafts', $this->payload());

        $response->assertCreated()
            ->assertJsonPath('data.statut', 'optimal')
            ->assertJsonCount(2, 'data.versions')
            ->assertJsonStructure([
                'data' => [
                    'placements' => [
                        [
                            'seance_id',
                            'jour',
                            'heure_debut',
                            'heure_fin',
                            'module',
                            'program_code',
                            'enseignant',
                            'groupes',
                        ],
                    ],
                ],
            ]);
        $this->assertNotEmpty($response->json('data.placements'));

        $this->assertSame(
            $before + 2,
            TimetableVersion::query()->where('status', TimetableVersion::STATUS_DRAFT)->count()
        );

        $versions = $response->json('data.versions');
        $this->assertContains('GLIN', array_column($versions, 'program_code'));
        $this->assertContains('CDL2', array_column($versions, 'program_code'));

        foreach ($versions as $version) {
            $this->assertGreaterThan(0, $version['sessions_count']);
            $draft = TimetableVersion::query()->where('public_id', $version['id'])->firstOrFail();
            $this->assertSame(TimetableVersion::STATUS_DRAFT, $draft->status);
            $this->assertSame('Généré par le solveur', $draft->reason);
            $this->assertSame($version['sessions_count'], $draft->sessions()->count());
            $this->assertTrue(
                $draft->sessions()->where('kind', TimetableSession::KIND_RECURRING)->exists()
            );
        }
    }

    public function test_unknown_program_returns_validation_error(): void
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();

        $payload = $this->payload();
        $payload['filieres'][0]['program_code'] = 'INCONNU';

        $this->actingAs($admin)
            ->postJson('/api/admin/solver/drafts', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['filieres.0.program_code']);

        $this->assertSame(
            0,
            TimetableVersion::query()->where('reason', 'Généré par le solveur')->count()
        );
    }

    public function test_impossible_solution_creates_no_drafts(): void
    {
        $this->mock(SolverRunner::class, function ($mock) {
            $mock->shouldReceive('run')->once()->andReturn([
                'statut' => 'impossible',
                'message' => 'Aucune solution.',
                'seances' => [],
                'contraintes_bloquees' => ['Trop de séances'],
                'meta' => ['temps_s' => 0.2],
            ]);
        });

        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $before = TimetableVersion::query()->count();

        $this->actingAs($admin)
            ->postJson('/api/admin/solver/drafts', $this->payload())
            ->assertUnprocessable()
            ->assertJsonPath('data.statut', 'impossible')
            ->assertJsonPath('data.versions', []);

        $this->assertSame($before, TimetableVersion::query()->count());
    }

    public function test_non_admin_is_forbidden(): void
    {
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, 1);

        $this->actingAs($coordinator)
            ->postJson('/api/admin/solver/drafts', $this->payload())
            ->assertForbidden();
    }

    private function mockRunnerOptimal(): void
    {
        $this->mock(SolverRunner::class, function ($mock) {
            $mock->shouldReceive('run')->once()->andReturnUsing(function (array $problem) {
                $roomId = $problem['salles'][0]['id'];
                $jours = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'];
                $placements = [];
                foreach (array_values($problem['seances']) as $i => $seance) {
                    $placements[] = [
                        'seance_id' => $seance['id'],
                        'jour' => $jours[$i % count($jours)],
                        'creneau' => 1,
                        'creneau_num' => 1,
                        'salle' => $roomId,
                        'enseignant' => $seance['enseignants_possibles'][0],
                        'heure_debut' => '08:30',
                        'heure_fin' => '10:15',
                    ];
                }

                return [
                    'statut' => 'optimal',
                    'message' => 'Solution optimale trouvée.',
                    'seances' => $placements,
                    'contraintes_bloquees' => [],
                    'meta' => ['temps_s' => 0.1, 'objectif' => 0],
                ];
            });
        });
    }

    /** @return array<string, mixed> */
    private function payload(): array
    {
        return [
            'valid_from' => '2026-09-01',
            'valid_to' => '2026-12-20',
            'parametres' => ['timeout_s' => 5, 'max_creneaux_par_jour' => 3],
            'filieres' => [
                [
                    'program_code' => 'GLIN',
                    'effectif' => 48,
                    'modules' => [
                        [
                            'module_code' => 'GLIN-ALG501',
                            'charges' => [
                                ['type' => 'cours', 'creneaux_par_semaine' => 1],
                                ['type' => 'td', 'creneaux_par_semaine' => 1, 'necessite_groupes' => true],
                            ],
                            'enseignants' => ['enseignant01@uiz.ac.ma'],
                        ],
                    ],
                ],
                [
                    'program_code' => 'CDL2',
                    'effectif' => 40,
                    'modules' => [
                        [
                            'module_code' => 'CDL2-COM301',
                            'charges' => [
                                ['type' => 'cours', 'creneaux_par_semaine' => 1],
                            ],
                            'enseignants' => ['enseignant04@uiz.ac.ma'],
                        ],
                    ],
                ],
            ],
            'salles' => ['Amphi 1', 'Salle 101'],
            'indisponibilites' => [],
            'jours_bloques' => [],
        ];
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }
}
