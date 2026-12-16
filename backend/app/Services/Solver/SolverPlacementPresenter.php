<?php

namespace App\Services\Solver;

use App\Models\Module;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\User;

class SolverPlacementPresenter
{
    /**
     * Enrichit les placements OR-Tools pour l’animation front.
     *
     * @param  array{seances?: list<array<string, mixed>>}  $solverResult
     * @param  array<string, mixed>  $problem
     * @return list<array<string, mixed>>
     */
    public function present(array $solverResult, SolverMapping $mapping, array $problem): array
    {
        $placements = $solverResult['seances'] ?? [];
        if (! is_array($placements) || $placements === []) {
            return [];
        }

        $moduleIds = collect($mapping->seances)->pluck('module_id')->unique()->filter()->all();
        $modules = Module::query()->whereIn('id', $moduleIds)->get()->keyBy('id');

        $roomIds = collect($placements)->pluck('salle')->filter()->map(fn ($id) => (int) $id)->unique()->all();
        $rooms = Room::query()->whereIn('id', $roomIds)->get()->keyBy('id');

        $teacherIds = collect($placements)->pluck('enseignant')->filter()->map(fn ($id) => (int) $id)->unique()->all();
        $teachers = User::query()->whereIn('id', $teacherIds)->get()->keyBy('id');

        $groupIds = collect($mapping->seances)->flatMap(fn ($meta) => $meta['group_ids'])->unique()->filter()->all();
        $groups = StudentGroup::query()->whereIn('id', $groupIds)->get()->keyBy('id');

        $problemSeances = collect($problem['seances'] ?? [])->keyBy('id');

        $out = [];
        foreach ($placements as $placement) {
            $seanceId = (int) ($placement['seance_id'] ?? 0);
            $meta = $mapping->seances[$seanceId] ?? null;
            if ($meta === null) {
                continue;
            }

            $module = $modules->get($meta['module_id']);
            $teacherId = (int) ($placement['enseignant'] ?? 0);
            $roomId = isset($placement['salle']) ? (int) $placement['salle'] : null;
            $room = $roomId ? $rooms->get($roomId) : null;
            $teacher = $teachers->get($teacherId);
            $problemSeance = $problemSeances->get($seanceId);
            $online = (bool) ($problemSeance['en_ligne'] ?? false) || $roomId === null;

            $out[] = [
                'seance_id' => $seanceId,
                'jour' => (string) ($placement['jour'] ?? ''),
                'creneau' => (int) ($placement['creneau'] ?? 0),
                'heure_debut' => substr((string) ($placement['heure_debut'] ?? ''), 0, 5),
                'heure_fin' => substr((string) ($placement['heure_fin'] ?? ''), 0, 5),
                'type' => $meta['type'],
                'module' => $module?->code ?: ($module?->title ?? 'Module'),
                'module_title' => $module?->title,
                'program_code' => $meta['program_code'],
                'salle' => $online ? null : ($room?->name),
                'enseignant' => $teacher?->name ?? 'Enseignant',
                'groupes' => collect($meta['group_ids'])
                    ->map(fn ($gid) => $groups->get($gid)?->name)
                    ->filter()
                    ->values()
                    ->all(),
                'online' => $online,
            ];
        }

        return $out;
    }
}
