<?php

namespace App\Scheduling;

use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use Illuminate\Database\Eloquent\Collection;

class VersionConflictCollector
{
    public function __construct(private readonly ConflictDetector $conflictDetector) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function blockingForVersion(TimetableVersion $version): array
    {
        $version->loadMissing('annualTrack.program');

        return $this->blockingForSessions($this->sessionsFor($version), $version);
    }

    /**
     * @param  Collection<int, TimetableSession>  $sessions
     * @return list<array<string, mixed>>
     */
    public function blockingForSessions(Collection $sessions, ?TimetableVersion $version = null): array
    {
        $conflicts = [];
        $programCode = $version?->annualTrack?->program?->code;

        foreach ($sessions as $session) {
            $session->loadMissing(['module', 'version.annualTrack.program']);
            foreach ($this->conflictDetector->detect(CandidateSession::fromModel($session)) as $conflict) {
                if ($conflict->severity !== Conflict::SEVERITY_ERROR) {
                    continue;
                }

                $key = implode('|', [
                    $session->public_id,
                    $conflict->type,
                    $conflict->resourceId,
                    $conflict->conflictingSessionId,
                    json_encode($conflict->period),
                ]);
                $conflicts[$key] = [
                    'candidate_session_id' => $session->public_id,
                    'program_code' => $programCode ?? $session->version?->annualTrack?->program?->code,
                    'module' => $session->module?->code,
                ] + $conflict->toArray();
            }
        }

        return array_values($conflicts);
    }

    /** @return Collection<int, TimetableSession> */
    public function sessionsFor(TimetableVersion $version): Collection
    {
        return $version->sessions()->with([
            'version.annualTrack.program',
            'groups.annualTrack.program',
            'groups.parent',
            'teachers',
            'room',
            'module',
        ])->orderBy('id')->get();
    }
}
