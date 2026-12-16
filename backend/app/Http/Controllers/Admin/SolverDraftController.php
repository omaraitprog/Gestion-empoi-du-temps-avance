<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Solver\SolverDraftImporter;
use App\Services\Solver\SolverPlacementPresenter;
use App\Services\Solver\SolverProblemBuilder;
use App\Services\Solver\SolverRunner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class SolverDraftController extends Controller
{
    public function __construct(
        private readonly SolverProblemBuilder $builder,
        private readonly SolverRunner $runner,
        private readonly SolverDraftImporter $importer,
        private readonly SolverPlacementPresenter $presenter,
    ) {}

    public function store(Request $request): JsonResponse
    {
        $payload = $request->all();
        if ($payload === []) {
            throw ValidationException::withMessages(['json' => 'Corps JSON vide.']);
        }

        try {
            [$problem, $mapping] = $this->builder->build($payload);
            $result = $this->runner->run($problem);
        } catch (ValidationException $e) {
            throw $e;
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['solver' => $e->getMessage()]);
        } catch (Throwable $e) {
            throw ValidationException::withMessages([
                'solver' => 'Erreur inattendue du solveur : '.$e->getMessage(),
            ]);
        }

        $statut = (string) ($result['statut'] ?? '');
        $placements = $this->presenter->present($result, $mapping, $problem);

        if (! in_array($statut, ['optimal', 'faisable'], true)) {
            return response()->json([
                'message' => $result['message'] ?? 'Aucune solution trouvée.',
                'data' => [
                    'statut' => $statut !== '' ? $statut : 'impossible',
                    'versions' => [],
                    'placements' => $placements,
                    'meta' => $result['meta'] ?? null,
                    'contraintes_bloquees' => $result['contraintes_bloquees'] ?? [],
                ],
            ], 422);
        }

        try {
            $versions = $this->importer->import($result, $mapping, $request->user());
        } catch (RuntimeException $e) {
            throw ValidationException::withMessages(['import' => $e->getMessage()]);
        }

        return response()->json([
            'data' => [
                'statut' => $statut,
                'versions' => $versions,
                'placements' => $placements,
                'meta' => $result['meta'] ?? null,
                'contraintes_bloquees' => $result['contraintes_bloquees'] ?? [],
            ],
        ], 201);
    }
}
