<?php

namespace App\Scheduling;

use App\Models\CalendarPeriod;
use App\Models\TeacherUnavailability;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;

class DatabaseEffectiveSessionProvider implements EffectiveSessionProvider
{
    public function sessionsFor(CandidateSession $candidate): iterable
    {
        return TimetableSession::query()
            ->whereHas('version', function ($versions) use ($candidate) {
                $versions->where(function ($visible) use ($candidate) {
                    $visible->where(function ($published) use ($candidate) {
                        $published->where('status', TimetableVersion::STATUS_PUBLISHED)
                            ->when($candidate->ownerTrackId !== null, fn ($query) => $query->where('annual_track_id', '!=', $candidate->ownerTrackId));
                    });
                    if ($candidate->ownerVersionId !== null) {
                        $visible->orWhere('id', $candidate->ownerVersionId);
                    }
                });
            })
            ->when($candidate->id !== null, fn ($sessions) => $sessions->where('public_id', '!=', $candidate->id))
            ->with([
                'version.annualTrack.program',
                'groups.annualTrack.program',
                'groups.parent',
                'teachers',
                'room',
            ])
            ->get()
            ->map(fn (TimetableSession $session) => CandidateSession::fromModel($session))
            ->all();
    }

    public function unavailabilitiesFor(array $teacherIds): iterable
    {
        if ($teacherIds === []) {
            return [];
        }

        return TeacherUnavailability::query()
            ->with('teacher:id,public_id')
            ->whereHas('teacher', fn ($teachers) => $teachers->whereIn('public_id', $teacherIds))
            ->get()
            ->map(fn (TeacherUnavailability $slot) => new TeacherUnavailabilitySlot(
                id: $slot->public_id,
                teacherId: $slot->teacher->public_id,
                kind: $slot->kind,
                weekday: $slot->weekday,
                date: $slot->date?->toDateString(),
                startTime: substr((string) $slot->start_time, 0, 5),
                endTime: substr((string) $slot->end_time, 0, 5),
            ))
            ->all();
    }

    public function suspensionPeriods(): iterable
    {
        return CalendarPeriod::query()
            ->whereIn('type', [CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE])
            ->get()
            ->map(fn (CalendarPeriod $period) => new CalendarSuspensionPeriod(
                id: $period->public_id,
                type: $period->type,
                startDate: $period->start_date->toDateString(),
                endDate: $period->end_date->toDateString(),
                departmentId: $period->department_id,
            ))
            ->all();
    }
}
