<?php

namespace App\Services\PublicApi;

use App\Models\CalendarPeriod;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Support\Collection;

class OccurrenceExpander
{
    /**
     * @return list<array<string, mixed>>
     */
    public function expand(TimetableVersion $version, Carbon $from, Carbon $to, ?string $groupUlid = null, ?string $teacherUlid = null, ?string $roomUlid = null): array
    {
        $version->loadMissing([
            'sessions.module',
            'sessions.room',
            'sessions.groups',
            'sessions.teachers',
            'annualTrack.program',
        ]);

        return $this->expandSessions($version->sessions, $from, $to, $groupUlid, $teacherUlid, $roomUlid);
    }

    /**
     * @param  Collection<int, TimetableSession>  $sessions
     * @return list<array<string, mixed>>
     */
    public function expandSessions(Collection $sessions, Carbon $from, Carbon $to, ?string $groupUlid = null, ?string $teacherUlid = null, ?string $roomUlid = null): array
    {
        $suspensionDates = $this->suspensionDates($from, $to);
        $occurrences = [];
        $seen = [];

        foreach ($sessions as $session) {
            if ($groupUlid && ! $session->groups->contains(fn ($g) => $g->public_id === $groupUlid)) {
                continue;
            }
            if ($teacherUlid && ! $session->teachers->contains(fn ($t) => $t->public_id === $teacherUlid)) {
                continue;
            }
            if ($roomUlid && $session->room?->public_id !== $roomUlid) {
                continue;
            }

            foreach ($this->datesForSession($session, $from, $to, $suspensionDates) as $date) {
                $payload = $this->toOccurrence($session, $date);
                $key = $payload['id'].'|'.$payload['date'];
                if (isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;
                $occurrences[] = $payload;
            }
        }

        usort($occurrences, function (array $a, array $b): int {
            return [$a['date'], $a['start'], $a['id']] <=> [$b['date'], $b['start'], $b['id']];
        });

        return $occurrences;
    }

    /**
     * @param  Collection<int, string>  $suspensionDates
     * @return list<string>
     */
    private function datesForSession(TimetableSession $session, Carbon $from, Carbon $to, Collection $suspensionDates): array
    {
        if ($session->kind === TimetableSession::KIND_ONE_OFF) {
            if (! $session->event_date) {
                return [];
            }
            $date = Carbon::parse($session->event_date)->startOfDay();
            if ($date->lt($from) || $date->gt($to)) {
                return [];
            }

            return [$date->toDateString()];
        }

        if (! $session->day_of_week || ! $session->valid_from) {
            return [];
        }

        $windowStart = Carbon::parse($session->valid_from)->max($from)->startOfDay();
        $windowEnd = ($session->valid_to ? Carbon::parse($session->valid_to) : $to)->min($to)->startOfDay();
        if ($windowStart->gt($windowEnd)) {
            return [];
        }

        $dates = [];
        foreach (CarbonPeriod::create($windowStart, $windowEnd) as $day) {
            /** @var Carbon $day */
            if ((int) $day->dayOfWeekIso !== (int) $session->day_of_week) {
                continue;
            }
            if ($session->category === TimetableSession::CATEGORY_REGULAR && $suspensionDates->contains($day->toDateString())) {
                continue;
            }
            $dates[] = $day->toDateString();
        }

        return $dates;
    }

    /**
     * @return Collection<int, string>
     */
    private function suspensionDates(Carbon $from, Carbon $to): Collection
    {
        return CalendarPeriod::query()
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
            ->values();
    }

    /**
     * @return array<string, mixed>
     */
    private function toOccurrence(TimetableSession $session, string $date): array
    {
        return [
            'id' => $session->public_id,
            'date' => $date,
            'start' => substr((string) $session->start_time, 0, 5),
            'end' => substr((string) $session->end_time, 0, 5),
            'module' => $session->module->title,
            'type' => $session->type,
            'category' => $session->category,
            'teachers' => $session->teachers->map(fn ($t) => [
                'id' => $t->public_id,
                'name' => $t->name,
            ])->values()->all(),
            'groups' => $session->groups->map(fn ($g) => [
                'id' => $g->public_id,
                'name' => $g->name,
            ])->values()->all(),
            'room' => $session->mode === TimetableSession::MODE_ONLINE
                ? null
                : ($session->room ? ['id' => $session->room->public_id, 'name' => $session->room->name] : null),
            'online' => $session->mode === TimetableSession::MODE_ONLINE,
            'program' => $session->version->annualTrack->program->code,
        ];
    }
}
