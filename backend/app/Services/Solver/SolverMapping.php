<?php

namespace App\Services\Solver;

/**
 * Correspondance entre les IDs numériques du solveur et les entités BDD.
 */
final class SolverMapping
{
    /** @var array<int, array{track_id: int, program_code: string, module_id: int, type: string, group_ids: list<int>, teacher_ids: list<int>}> */
    public array $seances = [];

    /** @var array<int, int> solver room id => DB room id */
    public array $rooms = [];

    /** @var array<int, int> solver teacher id => DB user id */
    public array $teachers = [];

    /** @var array<int, int> solver group id => DB student_group id */
    public array $groups = [];

    /** @var array<int, string> track_id => program_code */
    public array $tracks = [];

    public string $validFrom;

    public ?string $validTo;

    public function __construct(string $validFrom, ?string $validTo = null)
    {
        $this->validFrom = $validFrom;
        $this->validTo = $validTo;
    }
}
