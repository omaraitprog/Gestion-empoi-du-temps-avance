<?php

namespace App\Services\Solver;

use App\Models\AnnualTrack;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class SolverDraftImporter
{
    private const JOUR_TO_DOW = [
        'lundi' => 1,
        'mardi' => 2,
        'mercredi' => 3,
        'jeudi' => 4,
        'vendredi' => 5,
        'samedi' => 6,
        'dimanche' => 7,
    ];

    /**
     * @param  array{statut: string, seances?: list<array<string, mixed>>, message?: string, contraintes_bloquees?: list<string>, meta?: array<string, mixed>}  $solverResult
     * @return list<array{id: string, program_code: string, number: int, sessions_count: int}>
     */
    public function import(array $solverResult, SolverMapping $mapping, User $actor): array
    {
        $statut = $solverResult['statut'] ?? '';
        if (! in_array($statut, ['optimal', 'faisable'], true)) {
            throw new RuntimeException('Import refusé : le solveur n’a pas trouvé de solution.');
        }

        $placements = $solverResult['seances'] ?? [];
        if (! is_array($placements) || $placements === []) {
            throw new RuntimeException('Aucune séance placée à importer.');
        }

        /** @var array<int, list<array{placement: array<string, mixed>, meta: array<string, mixed>}>> $byTrack */
        $byTrack = [];
        foreach ($placements as $placement) {
            $seanceId = (int) ($placement['seance_id'] ?? 0);
            $meta = $mapping->seances[$seanceId] ?? null;
            if ($meta === null) {
                throw new RuntimeException("Séance solveur inconnue : {$seanceId}.");
            }
            $byTrack[$meta['track_id']][] = ['placement' => $placement, 'meta' => $meta];
        }

        return DB::transaction(function () use ($byTrack, $mapping, $actor) {
            $created = [];

            foreach ($byTrack as $trackId => $items) {
                $track = AnnualTrack::query()->with('program')->whereKey($trackId)->lockForUpdate()->firstOrFail();
                $number = (int) $track->versions()->max('number') + 1;
                $reason = 'Généré par le solveur';

                $version = $track->versions()->create([
                    'number' => $number,
                    'status' => TimetableVersion::STATUS_DRAFT,
                    'created_by' => $actor->id,
                    'reason' => $reason,
                ]);

                $version->transitions()->create([
                    'from_status' => null,
                    'to_status' => TimetableVersion::STATUS_DRAFT,
                    'actor_user_id' => $actor->id,
                    'reason' => $reason,
                ]);

                $count = 0;
                foreach ($items as $item) {
                    $this->createSession($version, $item['placement'], $item['meta'], $mapping);
                    $count++;
                }

                $created[] = [
                    'id' => $version->public_id,
                    'program_code' => $mapping->tracks[$trackId] ?? ($track->program->code ?? ''),
                    'number' => $number,
                    'sessions_count' => $count,
                ];
            }

            return $created;
        }, 3);
    }

    /**
     * @param  array<string, mixed>  $placement
     * @param  array{track_id: int, program_code: string, module_id: int, type: string, group_ids: list<int>, teacher_ids: list<int>}  $meta
     */
    private function createSession(TimetableVersion $version, array $placement, array $meta, SolverMapping $mapping): TimetableSession
    {
        $jour = strtolower((string) ($placement['jour'] ?? ''));
        $dayOfWeek = self::JOUR_TO_DOW[$jour] ?? null;
        if ($dayOfWeek === null) {
            throw new RuntimeException("Jour invalide dans la sortie solveur : {$jour}");
        }

        $start = substr((string) ($placement['heure_debut'] ?? ''), 0, 5);
        $end = substr((string) ($placement['heure_fin'] ?? ''), 0, 5);
        if ($start === '' || $end === '') {
            throw new RuntimeException('Horaires manquants dans la sortie solveur.');
        }

        $forceOnline = (bool) ($meta['en_ligne'] ?? false);
        $roomSolverId = $placement['salle'] ?? null;
        $roomId = null;
        $mode = TimetableSession::MODE_ONLINE;
        if (! $forceOnline && $roomSolverId !== null) {
            $roomId = $mapping->rooms[(int) $roomSolverId] ?? (int) $roomSolverId;
            $mode = TimetableSession::MODE_ONSITE;
        }

        $teacherSolverId = (int) ($placement['enseignant'] ?? 0);
        $teacherDbId = $mapping->teachers[$teacherSolverId] ?? $teacherSolverId;
        if ($teacherDbId <= 0) {
            throw new RuntimeException('Enseignant manquant pour une séance placée.');
        }

        $session = $version->sessions()->create([
            'module_id' => $meta['module_id'],
            'type' => $meta['type'],
            'category' => TimetableSession::CATEGORY_REGULAR,
            'kind' => TimetableSession::KIND_RECURRING,
            'day_of_week' => $dayOfWeek,
            'event_date' => null,
            'start_time' => $start,
            'end_time' => $end,
            'valid_from' => $mapping->validFrom,
            'valid_to' => $mapping->validTo,
            'mode' => $mode,
            'room_id' => $roomId,
            'notes' => 'Importé depuis le solveur',
        ]);

        $session->groups()->sync($meta['group_ids']);
        $session->teachers()->sync([$teacherDbId]);

        return $session;
    }
}
