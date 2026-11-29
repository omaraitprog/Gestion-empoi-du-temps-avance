<?php

namespace App\Services;

use App\Models\TeacherUnavailability;
use App\Models\TimetableSession;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

class TeacherUnavailabilityOverlapFinder
{
    /**
     * Find the teacher's own sessions that overlap an unavailability.
     * The result is informational and must never prevent saving the unavailability.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function find(TeacherUnavailability $unavailability): Collection
    {
        $sessions = TimetableSession::query()
            ->with(['module:id,title', 'room:id,name'])
            ->whereHas('teachers', fn ($query) => $query->where('users.id', $unavailability->user_id))
            ->where('start_time', '<', $unavailability->end_time)
            ->where('end_time', '>', $unavailability->start_time);

        if ($unavailability->kind === TeacherUnavailability::KIND_WEEKLY) {
            $sessions
                ->where('kind', TimetableSession::KIND_RECURRING)
                ->where('day_of_week', $unavailability->weekday)
                ->where(function ($query) {
                    $query->whereNull('valid_to')->orWhereDate('valid_to', '>=', today());
                });
        } else {
            $date = CarbonImmutable::parse($unavailability->date);
            $sessions->where(function ($query) use ($date) {
                $query->where(function ($recurring) use ($date) {
                    $recurring
                        ->where('kind', TimetableSession::KIND_RECURRING)
                        ->where('day_of_week', $date->dayOfWeekIso)
                        ->where(function ($validFrom) use ($date) {
                            $validFrom->whereNull('valid_from')->orWhereDate('valid_from', '<=', $date);
                        })
                        ->where(function ($validTo) use ($date) {
                            $validTo->whereNull('valid_to')->orWhereDate('valid_to', '>=', $date);
                        });
                })->orWhere(function ($oneOff) use ($date) {
                    $oneOff
                        ->where('kind', TimetableSession::KIND_ONE_OFF)
                        ->whereDate('event_date', $date);
                });
            });
        }

        return $sessions
            ->orderBy('start_time')
            ->get()
            ->map(function (TimetableSession $session) use ($unavailability): array {
                return [
                    'public_id' => $session->public_id,
                    'module' => $session->module?->title,
                    'type' => $session->type,
                    'kind' => $session->kind,
                    'date' => $session->kind === TimetableSession::KIND_ONE_OFF
                        ? $session->event_date?->toDateString()
                        : ($unavailability->kind === TeacherUnavailability::KIND_DATED
                            ? $unavailability->date?->toDateString()
                            : null),
                    'weekday' => $session->kind === TimetableSession::KIND_RECURRING
                        ? $session->day_of_week
                        : null,
                    'start_time' => substr((string) $session->start_time, 0, 5),
                    'end_time' => substr((string) $session->end_time, 0, 5),
                    'room' => $session->room?->name,
                ];
            })
            ->values();
    }
}
