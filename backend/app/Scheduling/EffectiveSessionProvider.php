<?php

namespace App\Scheduling;

interface EffectiveSessionProvider
{
    /** @return iterable<CandidateSession> */
    public function sessionsFor(CandidateSession $candidate): iterable;

    /** @param  list<int|string>  $teacherIds
     *  @return iterable<TeacherUnavailabilitySlot>
     */
    public function unavailabilitiesFor(array $teacherIds): iterable;

    /** @return iterable<CalendarSuspensionPeriod> */
    public function suspensionPeriods(): iterable;
}
