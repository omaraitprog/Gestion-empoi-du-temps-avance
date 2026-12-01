<?php

namespace App\Scheduling;

use App\Models\StudentGroup;
use App\Models\TimetableSession;

class CandidateSession
{
    /**
     * @param  list<CandidateGroup>  $groups
     * @param  list<int|string>  $teacherIds
     * @param  array<string, string>  $teacherNames  public_id => nom d’affichage
     */
    public function __construct(
        public readonly int|string|null $id,
        public readonly string $kind,
        public readonly string $category,
        public readonly ?int $dayOfWeek,
        public readonly ?string $eventDate,
        public readonly ?string $validFrom,
        public readonly ?string $validTo,
        public readonly string $startTime,
        public readonly string $endTime,
        public readonly string $mode,
        public readonly array $groups = [],
        public readonly array $teacherIds = [],
        public readonly ?CandidateRoom $room = null,
        public readonly string $type = '',
        public readonly int|string|null $ownerTrackId = null,
        public readonly int|string|null $ownerDepartmentId = null,
        public readonly int|string|null $ownerVersionId = null,
        public readonly array $teacherNames = [],
        public readonly string $summary = '',
    ) {}

    public static function fromModel(TimetableSession $session): self
    {
        $session->loadMissing([
            'version.annualTrack.program',
            'groups.annualTrack.program',
            'groups.parent',
            'teachers',
            'room',
            'module',
        ]);

        $groups = $session->groups->map(function (StudentGroup $group): CandidateGroup {
            $ancestors = [];
            $parent = $group->parent;
            $seen = [];
            while ($parent && ! isset($seen[(string) $parent->id])) {
                $seen[(string) $parent->id] = true;
                $ancestors[] = $parent->public_id;
                $parent = $parent->parent;
            }

            return new CandidateGroup(
                id: $group->public_id,
                parentId: $group->parent?->public_id,
                size: $group->size,
                trackId: $group->annual_track_id,
                departmentId: $group->annualTrack->program->department_id,
                name: $group->name,
                ancestorIds: $ancestors,
            );
        })->values()->all();

        $room = $session->room
            ? new CandidateRoom($session->room->public_id, $session->room->capacity, $session->room->type, $session->room->name)
            : null;

        $teacherNames = $session->teachers
            ->mapWithKeys(fn ($teacher) => [(string) $teacher->public_id => (string) $teacher->name])
            ->all();

        $programCode = $session->version->annualTrack->program->code;
        $moduleTitle = $session->module?->title;
        $summary = trim(($moduleTitle ? $moduleTitle.' · ' : '').$programCode);

        return new self(
            id: $session->public_id,
            kind: $session->kind,
            category: $session->category,
            dayOfWeek: $session->day_of_week,
            eventDate: $session->event_date?->toDateString(),
            validFrom: $session->valid_from?->toDateString(),
            validTo: $session->valid_to?->toDateString(),
            startTime: substr((string) $session->start_time, 0, 5),
            endTime: substr((string) $session->end_time, 0, 5),
            mode: $session->mode,
            groups: $groups,
            teacherIds: $session->teachers->pluck('public_id')->all(),
            room: $room,
            type: $session->type,
            ownerTrackId: $session->version->annualTrack->id,
            ownerDepartmentId: $session->version->annualTrack->program->department_id,
            ownerVersionId: $session->timetable_version_id,
            teacherNames: $teacherNames,
            summary: $summary,
        );
    }

    /** @return list<int|string> */
    public function trackIds(): array
    {
        return array_values(array_unique(array_filter(array_map(
            fn (CandidateGroup $group) => $group->trackId,
            $this->groups
        ), fn ($id) => $id !== null)));
    }

    /** @return list<int|string> */
    public function departmentIds(): array
    {
        $ids = array_map(fn (CandidateGroup $group) => $group->departmentId, $this->groups);
        if ($this->ownerDepartmentId !== null) {
            $ids[] = $this->ownerDepartmentId;
        }

        return array_values(array_unique(array_filter($ids, fn ($id) => $id !== null)));
    }
}
