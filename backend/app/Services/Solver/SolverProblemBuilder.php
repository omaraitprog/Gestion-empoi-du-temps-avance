<?php

namespace App\Services\Solver;

use App\Models\AnnualTrack;
use App\Models\CalendarPeriod;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\ScheduleGrid;
use App\Models\StudentGroup;
use App\Models\TeacherUnavailability;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class SolverProblemBuilder
{
    private const JOURS = [
        1 => 'lundi',
        2 => 'mardi',
        3 => 'mercredi',
        4 => 'jeudi',
        5 => 'vendredi',
        6 => 'samedi',
        7 => 'dimanche',
    ];

    /**
     * @param  array<string, mixed>  $payload
     * @return array{0: array<string, mixed>, 1: SolverMapping}
     */
    public function build(array $payload): array
    {
        $validFrom = (string) ($payload['valid_from'] ?? '');
        $validTo = isset($payload['valid_to']) ? (string) $payload['valid_to'] : null;
        if ($validFrom === '') {
            throw ValidationException::withMessages(['valid_from' => 'La date de début (valid_from) est obligatoire.']);
        }

        $filieres = $payload['filieres'] ?? null;
        if (! is_array($filieres) || $filieres === []) {
            throw ValidationException::withMessages(['filieres' => 'Au moins une filière est requise.']);
        }

        $mapping = new SolverMapping($validFrom, $validTo);
        $params = is_array($payload['parametres'] ?? null) ? $payload['parametres'] : [];

        $resolvedTracks = [];
        $regimes = [];

        foreach ($filieres as $index => $filiere) {
            if (! is_array($filiere)) {
                throw ValidationException::withMessages(["filieres.{$index}" => 'Filière invalide.']);
            }
            $code = strtoupper(trim((string) ($filiere['program_code'] ?? '')));
            if ($code === '') {
                throw ValidationException::withMessages(["filieres.{$index}.program_code" => 'Code filière obligatoire.']);
            }

            $program = Program::query()->where('code', $code)->where('active', true)->first();
            if (! $program) {
                throw ValidationException::withMessages([
                    "filieres.{$index}.program_code" => "Filière inconnue ou inactive : {$code}.",
                ]);
            }

            $requestedTrackId = isset($filiere['annual_track_id']) ? (int) $filiere['annual_track_id'] : 0;
            $trackQuery = AnnualTrack::query()
                ->where('program_id', $program->id)
                ->where('active', true);
            if ($requestedTrackId > 0) {
                $track = (clone $trackQuery)->where('id', $requestedTrackId)->first();
                if (! $track) {
                    throw ValidationException::withMessages([
                        "filieres.{$index}.annual_track_id" => "Parcours inconnu ou inactif pour {$code}.",
                    ]);
                }
            } else {
                $track = $trackQuery
                    ->orderByDesc('academic_year_id')
                    ->orderBy('semester')
                    ->first();
            }
            if (! $track) {
                throw ValidationException::withMessages([
                    "filieres.{$index}.program_code" => "Aucun parcours actif pour {$code}.",
                ]);
            }

            $resolvedTracks[] = [
                'index' => $index,
                'program' => $program,
                'track' => $track,
                'effectif' => isset($filiere['effectif']) ? (int) $filiere['effectif'] : null,
                'modules' => $filiere['modules'] ?? [],
            ];
            $regimes[$track->regime] = true;
            $mapping->tracks[$track->id] = $code;
        }

        $rooms = $this->resolveRooms($payload['salles'] ?? null);
        foreach ($rooms as $room) {
            $mapping->rooms[$room->id] = $room->id;
        }

        $grid = $this->resolveGrid(array_keys($regimes));
        [$jours, $creneaux] = $this->buildSchedule($grid);

        $groupesPayload = [];
        $enseignantsPayload = [];
        $seancesPayload = [];
        $nextSeanceId = 1;

        foreach ($resolvedTracks as $resolved) {
            /** @var AnnualTrack $track */
            $track = $resolved['track'];
            $index = $resolved['index'];
            $effectifOverride = $resolved['effectif'];

            $groups = StudentGroup::query()
                ->where('annual_track_id', $track->id)
                ->where('active', true)
                ->orderBy('id')
                ->get();
            if ($groups->isEmpty()) {
                throw ValidationException::withMessages([
                    "filieres.{$index}" => "Aucun groupe actif pour {$resolved['program']->code}.",
                ]);
            }

            $promotion = $groups->firstWhere('kind', 'promotion') ?? $groups->firstWhere('parent_id', null) ?? $groups->first();
            $parentIds = $groups->pluck('parent_id')->filter()->unique()->all();
            $leafGroups = $groups
                ->filter(fn (StudentGroup $g) => in_array($g->kind, ['td', 'tp'], true)
                    || ($g->parent_id !== null && ! in_array($g->id, $parentIds, true)))
                ->values();
            if ($leafGroups->isEmpty()) {
                $leafGroups = $groups->filter(fn (StudentGroup $g) => $g->id !== $promotion->id)->values();
            }
            if ($leafGroups->isEmpty()) {
                $leafGroups = collect([$promotion]);
            }

            foreach ($groups as $group) {
                $effectif = $effectifOverride;
                if ($effectif === null) {
                    $effectif = (int) ($group->size ?? 0);
                } elseif ($group->id !== $promotion->id && $leafGroups->count() > 0) {
                    $effectif = (int) max(1, (int) floor($effectifOverride / max(1, $leafGroups->count())));
                }
                if ($group->id === $promotion->id && $effectifOverride !== null) {
                    $effectif = $effectifOverride;
                }

                $mapping->groups[$group->id] = $group->id;
                $groupesPayload[$group->id] = [
                    'id' => $group->id,
                    'nom' => $group->name,
                    'classe_id' => $promotion->id,
                    'parent_id' => $group->parent_id,
                    'effectif' => max(0, $effectif),
                ];
            }

            $modulesRaw = $resolved['modules'];
            if (! is_array($modulesRaw) || $modulesRaw === []) {
                throw ValidationException::withMessages([
                    "filieres.{$index}.modules" => 'Au moins un module est requis.',
                ]);
            }

            foreach ($modulesRaw as $mIndex => $moduleDef) {
                if (! is_array($moduleDef)) {
                    throw ValidationException::withMessages([
                        "filieres.{$index}.modules.{$mIndex}" => 'Module invalide.',
                    ]);
                }

                $moduleCode = trim((string) ($moduleDef['module_code'] ?? ''));
                if ($moduleCode === '') {
                    throw ValidationException::withMessages([
                        "filieres.{$index}.modules.{$mIndex}.module_code" => 'Code module obligatoire.',
                    ]);
                }

                $module = Module::query()
                    ->where('code', $moduleCode)
                    ->where('active', true)
                    ->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $track->id))
                    ->first();
                if (! $module) {
                    throw ValidationException::withMessages([
                        "filieres.{$index}.modules.{$mIndex}.module_code" => "Module inconnu pour {$resolved['program']->code} : {$moduleCode}.",
                    ]);
                }

                $teacherRefs = $moduleDef['enseignants'] ?? [];
                if (! is_array($teacherRefs) || $teacherRefs === []) {
                    throw ValidationException::withMessages([
                        "filieres.{$index}.modules.{$mIndex}.enseignants" => 'Au moins un enseignant est requis.',
                    ]);
                }
                $teachers = $this->resolveTeachers($teacherRefs, "filieres.{$index}.modules.{$mIndex}.enseignants");
                foreach ($teachers as $teacher) {
                    $mapping->teachers[$teacher->id] = $teacher->id;
                    $enseignantsPayload[$teacher->id] = [
                        'id' => $teacher->id,
                        'nom' => $teacher->name,
                    ];
                }

                $charges = $moduleDef['charges'] ?? [];
                if (! is_array($charges) || $charges === []) {
                    throw ValidationException::withMessages([
                        "filieres.{$index}.modules.{$mIndex}.charges" => 'Au moins une charge (cours/td/tp) est requise.',
                    ]);
                }

                $teacherIds = $teachers->pluck('id')->values()->all();

                foreach ($charges as $cIndex => $charge) {
                    if (! is_array($charge)) {
                        continue;
                    }
                    $type = strtolower(trim((string) ($charge['type'] ?? 'cours')));
                    $count = max(1, min(6, (int) ($charge['creneaux_par_semaine'] ?? 1)));
                    $duree = max(1, min(4, (int) ($charge['duree_creneaux'] ?? 1)));
                    $enLigne = (bool) ($charge['en_ligne'] ?? false);
                    $needsGroups = (bool) ($charge['necessite_groupes'] ?? in_array($type, ['td', 'tp'], true));

                    for ($n = 0; $n < $count; $n++) {
                        if ($needsGroups) {
                            // Parallélisme (D11) seulement s’il y a assez d’enseignants ;
                            // sinon clés uniques pour placer les groupes en séquence.
                            $canParallel = count($teacherIds) >= $leafGroups->count();
                            $sharedParallelKey = $canParallel
                                ? "{$module->id}-{$type}-{$track->id}-{$n}"
                                : null;
                            foreach ($leafGroups as $leaf) {
                                $sid = $nextSeanceId++;
                                $groupIds = [$leaf->id];
                                $effectif = (int) ($groupesPayload[$leaf->id]['effectif'] ?? $leaf->size ?? 0);
                                $seancesPayload[] = [
                                    'id' => $sid,
                                    'module' => $module->id,
                                    'type' => $type,
                                    'groupes' => $groupIds,
                                    'classe_id' => $promotion->id,
                                    'effectif' => $effectif,
                                    'enseignants_possibles' => $teacherIds,
                                    'duree_creneaux' => $duree,
                                    'en_ligne' => $enLigne,
                                    'parallel_key' => $sharedParallelKey ?? "solo-{$sid}",
                                ];
                                $mapping->seances[$sid] = [
                                    'track_id' => $track->id,
                                    'program_code' => $resolved['program']->code,
                                    'module_id' => $module->id,
                                    'type' => $type,
                                    'group_ids' => $groupIds,
                                    'teacher_ids' => $teacherIds,
                                    'en_ligne' => $enLigne,
                                    'duree_creneaux' => $duree,
                                ];
                            }
                        } else {
                            $sid = $nextSeanceId++;
                            // Le solveur bloque toute la promotion ; l’import ne rattache que ce groupe,
                            // sinon promotion + sous-groupes déclenchent un faux conflit de hiérarchie.
                            $solverGroupIds = $groups->pluck('id')->values()->all();
                            $groupIds = [$promotion->id];
                            $effectif = (int) ($groupesPayload[$promotion->id]['effectif'] ?? $promotion->size ?? 0);
                            $seancesPayload[] = [
                                'id' => $sid,
                                'module' => $module->id,
                                'type' => $type,
                                'groupes' => $solverGroupIds,
                                'classe_id' => $promotion->id,
                                'effectif' => $effectif,
                                'enseignants_possibles' => $teacherIds,
                                'duree_creneaux' => $duree,
                                'en_ligne' => $enLigne,
                            ];
                            $mapping->seances[$sid] = [
                                'track_id' => $track->id,
                                'program_code' => $resolved['program']->code,
                                'module_id' => $module->id,
                                'type' => $type,
                                'group_ids' => $groupIds,
                                'teacher_ids' => $teacherIds,
                                'en_ligne' => $enLigne,
                                'duree_creneaux' => $duree,
                            ];
                        }
                    }
                }
            }
        }

        if ($seancesPayload === []) {
            throw ValidationException::withMessages(['filieres' => 'Aucune séance à générer à partir des charges.']);
        }

        $indis = array_merge(
            $this->resolveIndisponibilites($payload['indisponibilites'] ?? [], $mapping),
            $this->databaseWeeklyIndisponibilites($mapping, $creneaux),
        );
        $indis = $this->uniqueIndisponibilites($indis);
        $joursBloques = $this->resolveJoursBloques(
            $payload['jours_bloques'] ?? [],
            $validFrom,
            $validTo,
            $jours,
        );

        $problem = [
            'jours' => $jours,
            'creneaux' => $creneaux,
            'salles' => $rooms->map(fn (Room $room) => [
                'id' => $room->id,
                'nom' => $room->name,
                'type' => $room->type,
                'capacite' => (int) $room->capacity,
            ])->values()->all(),
            'groupes' => array_values($groupesPayload),
            'enseignants' => array_values($enseignantsPayload),
            'seances' => $seancesPayload,
            'indisponibilites' => $indis,
            'occupations' => $this->publishedOccupations(
                array_keys($mapping->tracks),
                $validFrom,
                $validTo,
                $creneaux,
            ),
            'jours_bloques' => $joursBloques,
            'parametres' => [
                'max_creneaux_par_jour' => (int) ($params['max_creneaux_par_jour'] ?? 3),
                'timeout_s' => (float) ($params['timeout_s'] ?? 60),
                'poids' => is_array($params['poids'] ?? null) ? $params['poids'] : [],
            ],
        ];

        return [$problem, $mapping];
    }

    /**
     * Fusionne les jours bloqués explicites avec ceux entièrement couverts par DS/rattrapages
     * sur la fenêtre de validité (aucune occurrence de cours ne pourrait s’y tenir).
     *
     * @param  mixed  $explicit
     * @param  list<string>  $joursDisponibles
     * @return list<string>
     */
    private function resolveJoursBloques(mixed $explicit, string $validFrom, ?string $validTo, array $joursDisponibles): array
    {
        $blocked = [];
        if (is_array($explicit)) {
            foreach ($explicit as $day) {
                $name = strtolower(trim((string) $day));
                if ($name !== '') {
                    $blocked[$name] = true;
                }
            }
        }

        $from = Carbon::parse($validFrom)->startOfDay();
        $to = Carbon::parse($validTo ?: $validFrom)->startOfDay();
        if ($to->lt($from)) {
            $to = $from->copy();
        }

        $suspensionDates = CalendarPeriod::query()
            ->whereIn('type', [CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE])
            ->whereDate('start_date', '<=', $to->toDateString())
            ->whereDate('end_date', '>=', $from->toDateString())
            ->get()
            ->flatMap(function (CalendarPeriod $period) use ($from, $to) {
                $start = Carbon::parse($period->start_date)->max($from)->startOfDay();
                $end = Carbon::parse($period->end_date)->min($to)->startOfDay();
                $dates = [];
                foreach (CarbonPeriod::create($start, $end) as $day) {
                    $dates[] = $day->toDateString();
                }

                return $dates;
            })
            ->unique()
            ->values()
            ->all();

        if ($suspensionDates !== []) {
            $suspensionSet = array_fill_keys($suspensionDates, true);
            $nameToIso = array_flip(self::JOURS);

            foreach ($joursDisponibles as $jourName) {
                $iso = $nameToIso[$jourName] ?? null;
                if ($iso === null) {
                    continue;
                }
                $datesOfWeekday = [];
                foreach (CarbonPeriod::create($from, $to) as $day) {
                    if ((int) $day->dayOfWeekIso === (int) $iso) {
                        $datesOfWeekday[] = $day->toDateString();
                    }
                }
                if ($datesOfWeekday === []) {
                    continue;
                }
                $allSuspended = true;
                foreach ($datesOfWeekday as $date) {
                    if (! isset($suspensionSet[$date])) {
                        $allSuspended = false;
                        break;
                    }
                }
                if ($allSuspended) {
                    $blocked[$jourName] = true;
                }
            }
        }

        return array_keys($blocked);
    }

    /**
     * @param  mixed  $refs
     * @return Collection<int, Room>
     */
    private function resolveRooms(mixed $refs): Collection
    {
        $query = Room::query()->where('active', true)->orderBy('id');
        if (is_array($refs) && $refs !== []) {
            $names = [];
            $publicIds = [];
            foreach ($refs as $ref) {
                $ref = trim((string) $ref);
                if ($ref === '') {
                    continue;
                }
                if (str_contains($ref, '-') && strlen($ref) > 20) {
                    $publicIds[] = $ref;
                } else {
                    $names[] = Room::normalizeName($ref);
                }
            }
            $query->where(function ($q) use ($names, $publicIds) {
                if ($names !== []) {
                    $q->orWhereIn('name', $names);
                }
                if ($publicIds !== []) {
                    $q->orWhereIn('public_id', $publicIds);
                }
            });
        }

        $rooms = $query->get();
        if ($rooms->isEmpty()) {
            throw ValidationException::withMessages(['salles' => 'Aucune salle active trouvée.']);
        }

        return $rooms;
    }

    /**
     * @param  list<string>  $refs
     * @return Collection<int, User>
     */
    private function resolveTeachers(array $refs, string $errorKey): Collection
    {
        $emails = [];
        $publicIds = [];
        foreach ($refs as $ref) {
            $ref = trim((string) $ref);
            if ($ref === '') {
                continue;
            }
            if (str_contains($ref, '@')) {
                $emails[] = strtolower($ref);
            } else {
                $publicIds[] = $ref;
            }
        }

        $teachers = User::query()
            ->where('active', true)
            ->where(function ($q) use ($emails, $publicIds) {
                if ($emails !== []) {
                    $q->orWhereIn('email', $emails);
                }
                if ($publicIds !== []) {
                    $q->orWhereIn('public_id', $publicIds);
                }
            })
            ->orderBy('id')
            ->get();

        $teachers = $teachers->filter(fn (User $u) => $u->hasRole(UserRole::TEACHER))->values();

        foreach ($refs as $ref) {
            $ref = trim((string) $ref);
            if ($ref === '') {
                continue;
            }
            $ok = str_contains($ref, '@')
                ? in_array(strtolower($ref), array_map('strtolower', $teachers->pluck('email')->all()), true)
                : $teachers->contains(fn (User $u) => $u->public_id === $ref);
            if (! $ok) {
                throw ValidationException::withMessages([
                    $errorKey => "Enseignant introuvable ou sans rôle teacher : {$ref}.",
                ]);
            }
        }

        if ($teachers->isEmpty()) {
            throw ValidationException::withMessages([$errorKey => 'Aucun enseignant valide.']);
        }

        return $teachers;
    }

    /**
     * @param  list<string>  $regimes
     */
    private function resolveGrid(array $regimes): ScheduleGrid
    {
        $preferred = in_array('initial', $regimes, true) ? 'initial' : ($regimes[0] ?? 'initial');
        $grid = ScheduleGrid::query()->with('slots')->where('regime', $preferred)->first()
            ?? ScheduleGrid::query()->with('slots')->orderBy('id')->first();

        if (! $grid || $grid->slots->isEmpty()) {
            throw ValidationException::withMessages([
                'filieres' => 'Aucune grille horaire (schedule grid) configurée.',
            ]);
        }

        return $grid;
    }

    /**
     * @return array{0: list<string>, 1: list<array<string, mixed>>}
     */
    private function buildSchedule(ScheduleGrid $grid): array
    {
        $weekdays = $grid->slots->pluck('weekday')->unique()->sort()->values();
        $jours = [];
        foreach ($weekdays as $day) {
            $jours[] = self::JOURS[(int) $day] ?? 'jour'.$day;
        }

        $bands = [];
        foreach ($grid->slots as $slot) {
            $start = substr((string) $slot->starts_at, 0, 5);
            $end = substr((string) $slot->ends_at, 0, 5);
            $key = $start.'-'.$end;
            if (! isset($bands[$key])) {
                $bands[$key] = [
                    'start' => $start,
                    'end' => $end,
                    'weekdays' => [],
                ];
            }
            $bands[$key]['weekdays'][(int) $slot->weekday] = true;
        }

        $creneaux = [];
        $num = 1;
        foreach ($bands as $band) {
            $creneaux[] = [
                'id' => $num,
                'num' => $num,
                'heure_debut' => $band['start'],
                'heure_fin' => $band['end'],
                'ouvert_samedi' => isset($band['weekdays'][6]),
            ];
            $num++;
        }

        if ($jours === [] || $creneaux === []) {
            throw ValidationException::withMessages([
                'filieres' => 'La grille horaire ne contient aucun créneau utilisable.',
            ]);
        }

        return [$jours, $creneaux];
    }

    /**
     * @param  mixed  $raw
     * @return list<array<string, mixed>>
     */
    private function resolveIndisponibilites(mixed $raw, SolverMapping $mapping): array
    {
        if (! is_array($raw) || $raw === []) {
            return [];
        }

        $out = [];
        foreach ($raw as $item) {
            if (! is_array($item)) {
                continue;
            }
            $ref = trim((string) ($item['enseignant'] ?? ''));
            if ($ref === '') {
                continue;
            }
            $teacher = User::query()
                ->where(function ($q) use ($ref) {
                    $q->where('email', $ref)->orWhere('public_id', $ref);
                })
                ->first();
            if (! $teacher || ! isset($mapping->teachers[$teacher->id])) {
                continue;
            }
            $out[] = [
                'enseignant' => $teacher->id,
                'jour' => strtolower((string) ($item['jour'] ?? '')),
                'creneau' => (int) ($item['creneau'] ?? $item['creneau_id'] ?? 0),
                'stricte' => (bool) ($item['stricte'] ?? true),
                'poids' => (int) ($item['poids'] ?? 5),
            ];
        }

        return $out;
    }

    /**
     * @param  list<array<string, mixed>>  $creneaux
     * @return list<array<string, mixed>>
     */
    private function databaseWeeklyIndisponibilites(SolverMapping $mapping, array $creneaux): array
    {
        $teacherIds = array_keys($mapping->teachers);
        if ($teacherIds === []) {
            return [];
        }

        $slots = TeacherUnavailability::query()
            ->whereIn('user_id', $teacherIds)
            ->where('kind', TeacherUnavailability::KIND_WEEKLY)
            ->get();

        $out = [];
        foreach ($slots as $slot) {
            $jour = self::JOURS[(int) $slot->weekday] ?? null;
            if ($jour === null) {
                continue;
            }
            $start = substr((string) $slot->start_time, 0, 5);
            $end = substr((string) $slot->end_time, 0, 5);
            foreach ($creneaux as $creneau) {
                $slotStart = (string) ($creneau['heure_debut'] ?? '');
                $slotEnd = (string) ($creneau['heure_fin'] ?? '');
                if ($slotStart < $end && $start < $slotEnd) {
                    $out[] = [
                        'enseignant' => (int) $slot->user_id,
                        'jour' => $jour,
                        'creneau' => (int) ($creneau['id'] ?? $creneau['num'] ?? 0),
                        'stricte' => true,
                        'poids' => 5,
                    ];
                }
            }
        }

        return $out;
    }

    /**
     * Occupations déjà publiées des autres parcours : salles, enseignants et groupes.
     * Le parcours en cours de génération est exclu, car sa version publiée sera remplacée.
     *
     * @param  list<int>  $generatedTrackIds
     * @param  list<array<string, mixed>>  $creneaux
     * @return list<array<string, mixed>>
     */
    private function publishedOccupations(array $generatedTrackIds, string $validFrom, ?string $validTo, array $creneaux): array
    {
        $sessions = TimetableSession::query()
            ->whereHas('version', function ($versions) use ($generatedTrackIds) {
                $versions->where('status', TimetableVersion::STATUS_PUBLISHED)
                    ->whereNotIn('annual_track_id', $generatedTrackIds);
            })
            ->with(['groups:id', 'teachers:id', 'room:id'])
            ->get();

        $occupations = [];
        foreach ($sessions as $session) {
            if (! $this->sessionOverlapsWindow($session, $validFrom, $validTo)) {
                continue;
            }

            $jour = $this->sessionJour($session, $validFrom, $validTo);
            if ($jour === null) {
                continue;
            }

            $start = substr((string) $session->start_time, 0, 5);
            $end = substr((string) $session->end_time, 0, 5);
            $teacherIds = $session->teachers->pluck('id')->map(fn ($id) => (int) $id)->all();
            $groupIds = $session->groups->pluck('id')->map(fn ($id) => (int) $id)->all();
            $roomId = $session->mode === TimetableSession::MODE_ONSITE ? $session->room_id : null;

            foreach ($creneaux as $creneau) {
                $slotStart = (string) ($creneau['heure_debut'] ?? '');
                $slotEnd = (string) ($creneau['heure_fin'] ?? '');
                if ($slotStart === '' || $slotEnd === '' || ! ($slotStart < $end && $start < $slotEnd)) {
                    continue;
                }

                $occupations[] = [
                    'jour' => $jour,
                    'creneau' => (int) ($creneau['id'] ?? $creneau['num'] ?? 0),
                    'salle' => $roomId !== null ? (int) $roomId : null,
                    'enseignants' => $teacherIds,
                    'groupes' => $groupIds,
                ];
            }
        }

        return $occupations;
    }

    private function sessionOverlapsWindow(TimetableSession $session, string $validFrom, ?string $validTo): bool
    {
        if ($session->kind === TimetableSession::KIND_ONE_OFF) {
            $date = $session->event_date?->toDateString();
            if ($date === null) {
                return false;
            }
            $to = $validTo ?: $validFrom;

            return $date >= $validFrom && $date <= $to;
        }

        $sessionFrom = $session->valid_from?->toDateString() ?: '0000-01-01';
        $sessionTo = $session->valid_to?->toDateString() ?: '9999-12-31';
        $windowTo = $validTo ?: '9999-12-31';

        return $sessionFrom <= $windowTo && $validFrom <= $sessionTo;
    }

    private function sessionJour(TimetableSession $session, string $validFrom, ?string $validTo): ?string
    {
        if ($session->kind === TimetableSession::KIND_ONE_OFF) {
            $date = $session->event_date?->toDateString();
            if ($date === null || ! $this->sessionOverlapsWindow($session, $validFrom, $validTo)) {
                return null;
            }

            return self::JOURS[(int) Carbon::parse($date)->dayOfWeekIso] ?? null;
        }

        return self::JOURS[(int) $session->day_of_week] ?? null;
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @return list<array<string, mixed>>
     */
    private function uniqueIndisponibilites(array $items): array
    {
        $unique = [];
        foreach ($items as $item) {
            $key = ($item['enseignant'] ?? '').'|'.($item['jour'] ?? '').'|'.($item['creneau'] ?? '');
            $unique[$key] = $item;
        }

        return array_values($unique);
    }
}
