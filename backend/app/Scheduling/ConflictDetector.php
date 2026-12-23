<?php

namespace App\Scheduling;

use App\Models\CalendarPeriod;
use App\Models\TeacherUnavailability;
use App\Models\TimetableSession;
use Carbon\CarbonImmutable;

class ConflictDetector
{
    public const ROOM = 'room';

    public const TEACHER = 'teacher';

    public const GROUP = 'group';

    public const GROUP_HIERARCHY = 'group_hierarchy';

    public const UNAVAILABILITY = 'unavailability';

    public const CAPACITY = 'capacity';

    public const CAPACITY_WARNING = 'capacity_warning';

    public const ROOM_TYPE = 'room_type';

    public function __construct(private readonly EffectiveSessionProvider $provider) {}

    /**
     * Return resource conflicts and candidate warnings without performing any writes.
     *
     * @return list<Conflict>
     */
    public function detect(CandidateSession $candidate): array
    {
        $sessions = iterator_to_array((function () use ($candidate) {
            yield from $this->provider->sessionsFor($candidate);
        })(), false);
        $periods = iterator_to_array((function () {
            yield from $this->provider->suspensionPeriods();
        })(), false);
        $unavailabilities = iterator_to_array((function () use ($candidate) {
            yield from $this->provider->unavailabilitiesFor($candidate->teacherIds);
        })(), false);

        $conflicts = [];
        $this->addCandidateGroupRules($candidate, $conflicts);
        $this->addCapacityAndRoomTypeRules($candidate, $conflicts);
        $this->addUnavailabilityConflicts($candidate, $unavailabilities, $periods, $conflicts);

        foreach ($sessions as $existing) {
            if (! $existing instanceof CandidateSession || $this->isSameSession($candidate, $existing)) {
                continue;
            }

            $overlapPeriod = $this->effectiveOverlapPeriod($candidate, $existing, $periods);
            if ($overlapPeriod === null) {
                continue;
            }

            if ($candidate->mode === TimetableSession::MODE_ONSITE
                && $existing->mode === TimetableSession::MODE_ONSITE
                && $candidate->room !== null
                && $existing->room !== null
                && $this->sameId($candidate->room->id, $existing->room->id)) {
                $roomName = $candidate->room->name ?: (string) $candidate->room->id;
                $this->append($conflicts, new Conflict(
                    self::ROOM,
                    $candidate->room->id,
                    $existing->id,
                    $overlapPeriod,
                    sprintf(
                        'La salle %s est déjà réservée %s%s.',
                        $roomName,
                        $this->describePeriod($overlapPeriod),
                        $this->againstSummary($existing),
                    ),
                ));
            }

            foreach ($candidate->teacherIds as $teacherId) {
                if (in_array((string) $teacherId, array_map('strval', $existing->teacherIds), true)) {
                    $this->append($conflicts, new Conflict(
                        self::TEACHER,
                        $teacherId,
                        $existing->id,
                        $overlapPeriod,
                        sprintf(
                            'L’enseignant %s a déjà une séance %s%s.',
                            $this->teacherLabel($candidate, $existing, $teacherId),
                            $this->describePeriod($overlapPeriod),
                            $this->againstSummary($existing),
                        ),
                    ));
                }
            }

            foreach ($candidate->groups as $candidateGroup) {
                foreach ($existing->groups as $existingGroup) {
                    if ($this->groupsRelated($candidateGroup, $existingGroup)) {
                        $groupName = $candidateGroup->name ?: (string) $candidateGroup->id;
                        $this->append($conflicts, new Conflict(
                            self::GROUP,
                            $candidateGroup->id,
                            $existing->id,
                            $overlapPeriod,
                            sprintf(
                                'Le groupe %s (ou un groupe parent/enfant) est déjà occupé %s%s.',
                                $groupName,
                                $this->describePeriod($overlapPeriod),
                                $this->againstSummary($existing),
                            ),
                        ));
                    }
                }
            }
        }

        return $this->sorted($conflicts);
    }

    /** @param list<Conflict> $conflicts */
    private function addCandidateGroupRules(CandidateSession $candidate, array &$conflicts): void
    {
        foreach ($candidate->groups as $index => $group) {
            foreach (array_slice($candidate->groups, $index + 1) as $other) {
                if (! $this->groupsRelated($group, $other)) {
                    continue;
                }

                $descendant = in_array((string) $group->id, array_map('strval', $other->ancestorIds), true)
                    ? $other
                    : $group;
                $parent = $descendant === $other ? $group : $other;
                $parentName = $this->groupLabel($parent);
                $childName = $this->groupLabel($descendant);
                $this->append($conflicts, new Conflict(
                    self::GROUP_HIERARCHY,
                    $descendant->id,
                    null,
                    [],
                    sprintf(
                        'Vous avez coché « %s » et « %s » en même temps. « %s » est déjà inclus dans « %s », donc ces deux groupes ne doivent pas être sélectionnés ensemble. Décochez « %s » si la séance concerne seulement %s, ou décochez « %s » si elle concerne tout %s.',
                        $parentName,
                        $childName,
                        $childName,
                        $parentName,
                        $parentName,
                        $childName,
                        $childName,
                        $parentName,
                    ),
                ));
            }
        }
    }

    /** @param list<Conflict> $conflicts */
    private function addCapacityAndRoomTypeRules(CandidateSession $candidate, array &$conflicts): void
    {
        if ($candidate->mode !== TimetableSession::MODE_ONSITE || $candidate->room === null) {
            return;
        }

        if (stripos($candidate->type, 'TP') !== false
            && ! in_array(strtolower((string) $candidate->room->type), ['computer', 'lab'], true)) {
            $this->append($conflicts, new Conflict(
                self::ROOM_TYPE,
                $candidate->room->id,
                null,
                $this->candidatePeriod($candidate),
                'Un TP doit être placé dans une salle informatique ou un laboratoire.',
            ));
        }

        $unknownGroups = array_values(array_filter($candidate->groups, fn (CandidateGroup $group) => $group->size === null));
        if ($unknownGroups !== []) {
            $this->append($conflicts, new Conflict(
                self::CAPACITY_WARNING,
                $candidate->room->id,
                null,
                $this->candidatePeriod($candidate),
                'Effectif inconnu pour au moins un groupe : la capacité de la salle ne peut pas être vérifiée.',
                Conflict::SEVERITY_WARNING,
            ));

            return;
        }

        if ($candidate->room->capacity === null) {
            $this->append($conflicts, new Conflict(
                self::CAPACITY_WARNING,
                $candidate->room->id,
                null,
                $this->candidatePeriod($candidate),
                'Capacité inconnue pour cette salle : la capacité ne peut pas être vérifiée.',
                Conflict::SEVERITY_WARNING,
            ));

            return;
        }

        $required = array_sum(array_map(fn (CandidateGroup $group) => $group->size, $candidate->groups));
        if ($candidate->room->capacity < $required) {
            $this->append($conflicts, new Conflict(
                self::CAPACITY,
                $candidate->room->id,
                null,
                $this->candidatePeriod($candidate),
                sprintf('La salle %s a une capacité de %d places, inférieure aux %d places nécessaires.', $candidate->room->name ?: (string) $candidate->room->id, $candidate->room->capacity, $required),
            ));
        }
    }

    /**
     * @param  list<TeacherUnavailabilitySlot>  $slots
     * @param  list<CalendarSuspensionPeriod>  $periods
     * @param  list<Conflict>  $conflicts
     */
    private function addUnavailabilityConflicts(CandidateSession $candidate, array $slots, array $periods, array &$conflicts): void
    {
        foreach ($slots as $slot) {
            if (! $slot instanceof TeacherUnavailabilitySlot
                || ! in_array((string) $slot->teacherId, array_map('strval', $candidate->teacherIds), true)
                || ! $this->timesOverlap($candidate->startTime, $candidate->endTime, $slot->startTime, $slot->endTime)) {
                continue;
            }

            $period = $this->overlappingTime($candidate->startTime, $candidate->endTime, $slot->startTime, $slot->endTime);
            $dates = $this->datesForAvailability($candidate, $slot, $periods);
            foreach ($dates as $date) {
                $availabilityPeriod = $slot->kind === TeacherUnavailability::KIND_WEEKLY
                    && $candidate->kind === TimetableSession::KIND_RECURRING
                    ? $period + ['weekday' => $candidate->dayOfWeek, 'valid_from' => $candidate->validFrom, 'valid_to' => $candidate->validTo]
                    : $period + ['date' => $date];
                $this->append($conflicts, new Conflict(
                    self::UNAVAILABILITY,
                    $slot->teacherId,
                    null,
                    $availabilityPeriod,
                    sprintf(
                        'L’enseignant %s est indisponible %s.',
                        $this->teacherLabel($candidate, null, $slot->teacherId),
                        $this->describePeriod($availabilityPeriod),
                    ),
                ));
            }
        }
    }

    private function groupLabel(CandidateGroup $group): string
    {
        return $group->name !== '' ? $group->name : (string) $group->id;
    }

    private function teacherLabel(CandidateSession $candidate, ?CandidateSession $existing, int|string $teacherId): string
    {
        $key = (string) $teacherId;
        if (($candidate->teacherNames[$key] ?? '') !== '') {
            return $candidate->teacherNames[$key];
        }
        if ($existing && ($existing->teacherNames[$key] ?? '') !== '') {
            return $existing->teacherNames[$key];
        }

        return $key;
    }

    private function againstSummary(CandidateSession $existing): string
    {
        return $existing->summary !== '' ? ' (en conflit avec : '.$existing->summary.')' : '';
    }

    /** @param array<string, string|int|null> $period */
    private function describePeriod(array $period): string
    {
        $start = (string) ($period['start_time'] ?? '');
        $end = (string) ($period['end_time'] ?? '');
        $range = ($start !== '' && $end !== '') ? $start.'–'.$end : '';

        if (! empty($period['date'])) {
            return trim('le '.$period['date'].($range !== '' ? ' '.$range : ''));
        }

        $weekdays = [
            1 => 'lundi',
            2 => 'mardi',
            3 => 'mercredi',
            4 => 'jeudi',
            5 => 'vendredi',
            6 => 'samedi',
            7 => 'dimanche',
        ];
        $weekday = isset($period['weekday']) ? ($weekdays[(int) $period['weekday']] ?? null) : null;
        $parts = [];
        if ($weekday) {
            $parts[] = 'le '.$weekday;
        }
        if ($range !== '') {
            $parts[] = $range;
        }
        $from = $period['valid_from'] ?? null;
        $to = $period['valid_to'] ?? null;
        if ($from || $to) {
            $parts[] = sprintf('(valable %s → %s)', $from ?: '…', $to ?: '…');
        }

        return $parts !== [] ? implode(' ', $parts) : 'sur cette plage';
    }

    /** @param list<CalendarSuspensionPeriod> $periods
     *  @return list<string|null>
     */
    private function datesForAvailability(CandidateSession $candidate, TeacherUnavailabilitySlot $slot, array $periods): array
    {
        if ($candidate->kind === TimetableSession::KIND_ONE_OFF) {
            if (! $candidate->eventDate || ! $this->availabilityApplies($slot, $candidate->eventDate)) {
                return [];
            }

            return $this->isEffectiveOn($candidate, $candidate->eventDate, $periods) ? [$candidate->eventDate] : [];
        }

        if ($slot->kind === TeacherUnavailability::KIND_WEEKLY) {
            if ($slot->weekday !== $candidate->dayOfWeek) {
                return [];
            }

            $date = $this->firstActiveRecurringDate($candidate, $candidate, $periods);

            return $date === null ? [] : [$date];
        }

        if (! $slot->date || ! $this->recursOn($candidate, $slot->date)) {
            return [];
        }

        return $this->isEffectiveOn($candidate, $slot->date, $periods) ? [$slot->date] : [];
    }

    private function availabilityApplies(TeacherUnavailabilitySlot $slot, string $date): bool
    {
        if ($slot->kind === TeacherUnavailability::KIND_DATED) {
            return $slot->date === $date;
        }

        return $slot->weekday === CarbonImmutable::parse($date)->dayOfWeekIso;
    }

    /**
     * @param  list<CalendarSuspensionPeriod>  $periods
     * @return array<string, string|int|null>|null
     */
    private function effectiveOverlapPeriod(CandidateSession $a, CandidateSession $b, array $periods): ?array
    {
        if (! $this->timesOverlap($a->startTime, $a->endTime, $b->startTime, $b->endTime)) {
            return null;
        }

        $time = $this->overlappingTime($a->startTime, $a->endTime, $b->startTime, $b->endTime);
        $aOneOff = $a->kind === TimetableSession::KIND_ONE_OFF;
        $bOneOff = $b->kind === TimetableSession::KIND_ONE_OFF;

        if ($aOneOff && $bOneOff) {
            if ($a->eventDate === null || $a->eventDate !== $b->eventDate
                || ! $this->isEffectiveOn($a, $a->eventDate, $periods)
                || ! $this->isEffectiveOn($b, $b->eventDate, $periods)) {
                return null;
            }

            return $time + ['date' => $a->eventDate];
        }

        if ($aOneOff || $bOneOff) {
            $oneOff = $aOneOff ? $a : $b;
            $recurring = $aOneOff ? $b : $a;
            if (! $oneOff->eventDate || ! $this->recursOn($recurring, $oneOff->eventDate)
                || ! $this->isEffectiveOn($oneOff, $oneOff->eventDate, $periods)
                || ! $this->isEffectiveOn($recurring, $oneOff->eventDate, $periods)) {
                return null;
            }

            return $time + ['date' => $oneOff->eventDate];
        }

        if ($a->dayOfWeek === null || $a->dayOfWeek !== $b->dayOfWeek) {
            return null;
        }
        $date = $this->firstActiveRecurringDate($a, $b, $periods);
        if ($date === null) {
            return null;
        }

        return $time + [
            'weekday' => $a->dayOfWeek,
            'valid_from' => max($a->validFrom ?? $b->validFrom ?? $date, $b->validFrom ?? $a->validFrom ?? $date),
            'valid_to' => $this->minimumNullableDate($a->validTo, $b->validTo),
        ];
    }

    /**
     * Return one date in the common recurrence range where both regular sessions actually run.
     *
     * @param  list<CalendarSuspensionPeriod>  $periods
     */
    private function firstActiveRecurringDate(CandidateSession $a, CandidateSession $b, array $periods): ?string
    {
        if ($a->validFrom === null || $b->validFrom === null) {
            return null;
        }

        $start = max($a->validFrom, $b->validFrom);
        $end = $this->minimumNullableDate($a->validTo, $b->validTo);
        if ($end === null) {
            $relevantEnds = array_map(
                fn (CalendarSuspensionPeriod $period) => $period->endDate,
                array_filter($periods, fn (CalendarSuspensionPeriod $period) => $this->periodApplies($period, $a) || $this->periodApplies($period, $b)),
            );
            $horizon = $relevantEnds === [] ? $start : max($relevantEnds);
            $end = CarbonImmutable::parse(max($start, $horizon))->addDays(7)->toDateString();
        }
        if ($end < $start || $a->dayOfWeek === null) {
            return null;
        }

        $date = CarbonImmutable::parse($start);
        $daysUntilWeekday = ($a->dayOfWeek - $date->dayOfWeekIso + 7) % 7;
        $date = $date->addDays($daysUntilWeekday);
        $last = CarbonImmutable::parse($end);

        while ($date->lte($last)) {
            $day = $date->toDateString();
            if ($this->isEffectiveOn($a, $day, $periods) && $this->isEffectiveOn($b, $day, $periods)) {
                return $day;
            }
            $date = $date->addDays(7);
        }

        return null;
    }

    private function recursOn(CandidateSession $session, string $date): bool
    {
        if ($session->kind !== TimetableSession::KIND_RECURRING
            || $session->validFrom === null
            || $session->dayOfWeek !== CarbonImmutable::parse($date)->dayOfWeekIso
            || $date < $session->validFrom
            || ($session->validTo !== null && $date > $session->validTo)) {
            return false;
        }

        return true;
    }

    /** @param list<CalendarSuspensionPeriod> $periods */
    private function isEffectiveOn(CandidateSession $session, string $date, array $periods): bool
    {
        if ($session->kind === TimetableSession::KIND_ONE_OFF) {
            if ($session->eventDate !== $date) {
                return false;
            }
        } elseif (! $this->recursOn($session, $date)) {
            return false;
        }
        if ($session->category !== TimetableSession::CATEGORY_REGULAR) {
            return true;
        }

        foreach ($periods as $period) {
            if ($this->periodApplies($period, $session)
                && $period->startDate <= $date
                && $period->endDate >= $date) {
                return false;
            }
        }

        return true;
    }

    private function periodApplies(CalendarSuspensionPeriod $period, CandidateSession $session): bool
    {
        if (! in_array($period->type, [CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE], true)) {
            return false;
        }
        if ($period->departmentId === null) {
            return true;
        }

        return in_array((string) $period->departmentId, array_map('strval', $session->departmentIds()), true);
    }

    private function groupsRelated(CandidateGroup $a, CandidateGroup $b): bool
    {
        return $this->sameId($a->id, $b->id)
            || ($a->parentId !== null && $this->sameId($a->parentId, $b->id))
            || ($b->parentId !== null && $this->sameId($b->parentId, $a->id))
            || in_array((string) $a->id, array_map('strval', $b->ancestorIds), true)
            || in_array((string) $b->id, array_map('strval', $a->ancestorIds), true);
    }

    private function isSameSession(CandidateSession $a, CandidateSession $b): bool
    {
        return $a->id !== null && $b->id !== null && $this->sameId($a->id, $b->id);
    }

    private function sameId(int|string $a, int|string $b): bool
    {
        return (string) $a === (string) $b;
    }

    private function timesOverlap(string $aStart, string $aEnd, string $bStart, string $bEnd): bool
    {
        return $aStart < $bEnd && $aEnd > $bStart;
    }

    /** @return array{start_time: string, end_time: string} */
    private function overlappingTime(string $aStart, string $aEnd, string $bStart, string $bEnd): array
    {
        return ['start_time' => max($aStart, $bStart), 'end_time' => min($aEnd, $bEnd)];
    }

    /** @return array<string, string|int|null> */
    private function candidatePeriod(CandidateSession $candidate): array
    {
        $period = $this->overlappingTime($candidate->startTime, $candidate->endTime, $candidate->startTime, $candidate->endTime);
        if ($candidate->kind === TimetableSession::KIND_ONE_OFF) {
            return $period + ['date' => $candidate->eventDate];
        }

        return $period + [
            'weekday' => $candidate->dayOfWeek,
            'valid_from' => $candidate->validFrom,
            'valid_to' => $candidate->validTo,
        ];
    }

    private function minimumNullableDate(?string $a, ?string $b): ?string
    {
        if ($a === null) {
            return $b;
        }
        if ($b === null) {
            return $a;
        }

        return min($a, $b);
    }

    /** @param array<string, Conflict> $conflicts */
    private function append(array &$conflicts, Conflict $conflict): void
    {
        $key = implode('|', [
            $conflict->type,
            (string) $conflict->resourceId,
            (string) $conflict->conflictingSessionId,
            json_encode($conflict->period, JSON_THROW_ON_ERROR),
        ]);
        $conflicts[$key] = $conflict;
    }

    /** @param array<string, Conflict> $conflicts
     *  @return list<Conflict>
     */
    private function sorted(array $conflicts): array
    {
        $result = array_values($conflicts);
        usort($result, fn (Conflict $a, Conflict $b) => [
            $a->type,
            (string) $a->resourceId,
            (string) $a->conflictingSessionId,
            $a->period['start_time'] ?? '',
        ] <=> [
            $b->type,
            (string) $b->resourceId,
            (string) $b->conflictingSessionId,
            $b->period['start_time'] ?? '',
        ]);

        return $result;
    }
}
