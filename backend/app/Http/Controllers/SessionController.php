<?php

namespace App\Http\Controllers;

use App\Http\Requests\SessionWriteRequest;
use App\Models\Module;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use App\Scheduling\CandidateGroup;
use App\Scheduling\CandidateRoom;
use App\Scheduling\CandidateSession;
use App\Scheduling\Conflict;
use App\Scheduling\ConflictDetector;
use App\Services\SharedSessionAuthorization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SessionController extends Controller
{
    public function __construct(
        private readonly SharedSessionAuthorization $authorization,
        private readonly ConflictDetector $conflictDetector,
    ) {}

    public function check(SessionWriteRequest $request): JsonResponse
    {
        [$version, $module, $groups, $teachers, $room] = $this->resolveCandidateData($request->validated());
        $this->authorization->authorize($request->user(), $version, $groups);
        $candidate = $this->candidate($request->validated(), $version, $module, $groups, $teachers, $room);

        return response()->json(['conflicts' => $this->visibleConflicts($request->user(), $this->conflictDetector->detect($candidate))]);
    }

    public function store(SessionWriteRequest $request): JsonResponse
    {
        $data = $request->validated();
        [$version, $module, $groups, $teachers, $room] = $this->resolveCandidateData($data);
        $this->authorization->authorize($request->user(), $version, $groups);
        $this->ensureDraft($version);
        $candidate = $this->candidate($data, $version, $module, $groups, $teachers, $room);

        $session = DB::transaction(function () use ($data, $version, $module, $groups, $teachers, $room, $candidate, $request) {
            $this->lockResources($room, $teachers, $groups);
            $this->lockVersion($version);
            $this->ensureDraft($version->fresh());
            $this->assertNoBlockingConflicts($request->user(), $candidate);

            $session = $version->sessions()->create($this->sessionAttributes($data, $module, $room));
            $session->groups()->sync($groups->modelKeys());
            $session->teachers()->sync($teachers->modelKeys());

            return $session;
        }, 3);

        return response()->json(['data' => $this->serialize($session)], 201);
    }

    public function update(SessionWriteRequest $request, string $session): JsonResponse
    {
        $item = TimetableSession::query()->with(['version.annualTrack.program', 'groups.annualTrack.program'])->where('public_id', $session)->firstOrFail();
        $this->authorization->authorize($request->user(), $item->version, $item->groups);
        $this->ensureDraft($item->version);

        $data = $request->validated();
        abort_unless($data['version_id'] === $item->version->public_id, 422, 'Le parcours propriétaire ne peut pas être changé.');
        [$version, $module, $groups, $teachers, $room] = $this->resolveCandidateData($data);
        $this->authorization->authorize($request->user(), $version, $groups);
        $candidate = $this->candidate($data, $version, $module, $groups, $teachers, $room, $item->public_id);

        DB::transaction(function () use ($item, $version, $data, $module, $groups, $teachers, $room, $candidate, $request) {
            $lockedItem = TimetableSession::query()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            $this->lockResources($room, $teachers, $groups, $lockedItem);
            $this->lockVersion($version);
            $this->ensureDraft($version->fresh());
            $this->assertNoBlockingConflicts($request->user(), $candidate);

            $lockedItem->update($this->sessionAttributes($data, $module, $room));
            $lockedItem->groups()->sync($groups->modelKeys());
            $lockedItem->teachers()->sync($teachers->modelKeys());
        }, 3);

        return response()->json(['data' => $this->serialize($item->fresh())]);
    }

    public function destroy(Request $request, string $session): JsonResponse
    {
        $item = TimetableSession::query()->with(['version.annualTrack.program', 'groups.annualTrack.program', 'teachers', 'room'])->where('public_id', $session)->firstOrFail();
        $this->authorization->authorize($request->user(), $item->version, $item->groups);
        $this->ensureDraft($item->version);

        DB::transaction(function () use ($item) {
            $lockedItem = TimetableSession::query()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            $this->lockResources($item->room, $item->teachers, $item->groups, $lockedItem);
            $this->lockVersion($item->version);
            $this->ensureDraft($item->version->fresh());
            $lockedItem->delete();
        }, 3);

        return response()->json([], 204);
    }

    /** @return array{0: TimetableVersion, 1: Module, 2: Collection<int, StudentGroup>, 3: Collection<int, User>, 4: ?Room} */
    private function resolveCandidateData(array $data): array
    {
        $version = TimetableVersion::query()->with('annualTrack.program')->where('public_id', $data['version_id'])->firstOrFail();
        $module = Module::query()->where('public_id', $data['module_id'])->firstOrFail();
        if (! $module->annualTracks()->whereKey($version->annual_track_id)->exists()) {
            throw ValidationException::withMessages(['module_id' => 'Le module doit être rattaché au parcours propriétaire.']);
        }

        $groups = StudentGroup::query()->with(['annualTrack.program', 'parent'])->whereIn('public_id', $data['group_ids'])->where('active', true)->orderBy('id')->get();
        if ($groups->count() !== count($data['group_ids'])) {
            throw ValidationException::withMessages(['group_ids' => 'Tous les groupes doivent être actifs.']);
        }

        $teachers = User::query()->whereIn('public_id', $data['teacher_ids'])->where('active', true)->orderBy('id')->get();
        if ($teachers->count() !== count($data['teacher_ids']) || $teachers->contains(fn (User $teacher) => ! $teacher->hasRole(UserRole::TEACHER))) {
            throw ValidationException::withMessages(['teacher_ids' => 'Tous les enseignants doivent avoir un compte actif avec le rôle enseignant.']);
        }
        $assignedTeacherIds = $module->teachers()->pluck('users.id');
        if ($assignedTeacherIds->isNotEmpty() && $teachers->pluck('id')->diff($assignedTeacherIds)->isNotEmpty()) {
            throw ValidationException::withMessages(['teacher_ids' => 'L’enseignant doit être affecté au module sélectionné.']);
        }

        $room = isset($data['room_id']) ? Room::query()->where('public_id', $data['room_id'])->where('active', true)->first() : null;
        if (isset($data['room_id']) && ! $room) {
            throw ValidationException::withMessages(['room_id' => 'La salle doit être active.']);
        }

        return [$version, $module, $groups, $teachers, $room];
    }

    private function candidate(array $data, TimetableVersion $version, Module $module, Collection $groups, Collection $teachers, ?Room $room, ?string $id = null): CandidateSession
    {
        $candidateGroups = $groups->map(function (StudentGroup $group): CandidateGroup {
            $ancestors = [];
            $parent = $group->parent;
            while ($parent) {
                $ancestors[] = $parent->public_id;
                $parent = $parent->parent;
            }

            return new CandidateGroup($group->public_id, $group->parent?->public_id, $group->size, $group->annual_track_id, $group->annualTrack->program->department_id, $group->name, $ancestors);
        })->values()->all();
        $owner = $version->annualTrack;

        $teacherNames = $teachers
            ->mapWithKeys(fn (User $teacher) => [(string) $teacher->public_id => (string) $teacher->name])
            ->all();

        return new CandidateSession(
            id: $id,
            kind: $data['kind'], category: $data['category'],
            dayOfWeek: $data['day_of_week'] ?? null, eventDate: $data['event_date'] ?? null,
            validFrom: $data['valid_from'] ?? null, validTo: $data['valid_to'] ?? null,
            startTime: $data['start_time'], endTime: $data['end_time'], mode: $data['mode'],
            groups: $candidateGroups, teacherIds: $teachers->pluck('public_id')->all(),
            room: $room ? new CandidateRoom($room->public_id, $room->capacity, $room->type, $room->name) : null,
            type: $data['type'], ownerTrackId: $owner->id, ownerDepartmentId: $owner->program->department_id,
            ownerVersionId: $version->id,
            teacherNames: $teacherNames,
            summary: trim(($module->title !== '' ? $module->title.' · ' : '').$owner->program->code),
        );
    }

    /** @param list<Conflict> $conflicts @return list<array<string, mixed>> */
    private function visibleConflicts(User $actor, array $conflicts): array
    {
        $visible = [];
        foreach ($conflicts as $conflict) {
            if ($actor->isAdmin() || $conflict->conflictingSessionId === null) {
                $visible[] = $conflict->toArray();
                continue;
            }

            $other = TimetableSession::query()->with(['version.annualTrack.program', 'groups.annualTrack.program'])
                ->where('public_id', $conflict->conflictingSessionId)->first();
            if (! $other) {
                $visible[] = $conflict->toArray();
                continue;
            }
            $departmentIds = $other->groups->pluck('annualTrack.program.department_id')->push($other->version->annualTrack->program->department_id)->unique();
            $conflictDepartmentId = (int) $departmentIds->first();
            if ($departmentIds->count() === 1 && $actor->hasRole(UserRole::COORDINATOR, $conflictDepartmentId)) {
                $visible[] = $conflict->toArray();
            } else {
                $periodLabel = Conflict::periodLabel($conflict->period);
                $visible[] = [
                    'type' => 'resource_busy',
                    'label' => Conflict::labelFor('resource_busy'),
                    'resource_id' => null,
                    'session_id' => null,
                    'period' => $conflict->period,
                    'period_label' => $periodLabel,
                    'message' => $periodLabel !== ''
                        ? 'Ressource occupée '.$periodLabel.' (détail masqué : autre département).'
                        : 'Ressource occupée à cette heure (détail masqué : autre département).',
                    'severity' => Conflict::SEVERITY_ERROR,
                ];
            }
        }

        return $visible;
    }

    private function assertNoBlockingConflicts(User $actor, CandidateSession $candidate): void
    {
        $conflicts = $this->conflictDetector->detect($candidate);
        $blocking = array_values(array_filter($conflicts, fn (Conflict $conflict) => $conflict->severity === Conflict::SEVERITY_ERROR));
        if ($blocking !== []) {
            abort(response()->json(['message' => 'La séance présente des conflits.', 'conflicts' => $this->visibleConflicts($actor, $blocking)], 409));
        }
    }

    private function lockResources(?Room $room, Collection $teachers, Collection $groups, ?TimetableSession $existing = null): void
    {
        // Stable table order, then stable primary-key order within each resource type.
        $roomIds = collect([$room?->id, $existing?->room_id])->filter()->unique()->sort()->values();
        if ($roomIds->isNotEmpty()) Room::query()->whereIn('id', $roomIds)->orderBy('id')->lockForUpdate()->get();

        $teacherIds = $teachers->modelKeys();
        if ($existing) $teacherIds = array_merge($teacherIds, $existing->teachers()->pluck('users.id')->all());
        $teacherIds = collect($teacherIds)->unique()->sort()->values();
        if ($teacherIds->isNotEmpty()) User::query()->whereIn('id', $teacherIds)->orderBy('id')->lockForUpdate()->get();

        $groupIds = $groups->modelKeys();
        if ($existing) $groupIds = array_merge($groupIds, $existing->groups()->pluck('student_groups.id')->all());
        $groupIds = collect($groupIds)->unique()->sort()->values();
        if ($groupIds->isNotEmpty()) StudentGroup::query()->whereIn('id', $groupIds)->orderBy('id')->lockForUpdate()->get();
    }

    private function lockVersion(TimetableVersion $version): void
    {
        TimetableVersion::query()->whereKey($version->id)->lockForUpdate()->firstOrFail();
    }

    private function sessionAttributes(array $data, Module $module, ?Room $room): array
    {
        return [
            'module_id' => $module->id, 'type' => $data['type'], 'category' => $data['category'], 'kind' => $data['kind'],
            'day_of_week' => $data['day_of_week'] ?? null, 'event_date' => $data['event_date'] ?? null,
            'start_time' => $data['start_time'], 'end_time' => $data['end_time'],
            'valid_from' => $data['valid_from'] ?? null, 'valid_to' => $data['valid_to'] ?? null,
            'mode' => $data['mode'], 'room_id' => $room?->id, 'notes' => $data['notes'] ?? null,
        ];
    }

    private function ensureDraft(TimetableVersion $version): void
    {
        abort_unless($version->status === TimetableVersion::STATUS_DRAFT, 409, 'Seules les versions brouillon peuvent être modifiées.');
    }

    private function serialize(TimetableSession $session): array
    {
        $session->load(['version.annualTrack.program', 'module', 'room', 'groups.annualTrack.program', 'teachers']);

        return [
            'id' => $session->public_id, 'type' => $session->type, 'category' => $session->category, 'kind' => $session->kind,
            'day_of_week' => $session->day_of_week, 'event_date' => $session->event_date?->toDateString(),
            'start_time' => substr((string) $session->start_time, 0, 5), 'end_time' => substr((string) $session->end_time, 0, 5),
            'valid_from' => $session->valid_from?->toDateString(), 'valid_to' => $session->valid_to?->toDateString(),
            'mode' => $session->mode, 'room' => $session->room?->name, 'module' => $session->module->title,
            'owner_offering' => $session->version->annualTrack->program->code,
            'groups' => $session->groups->map(fn (StudentGroup $group) => ['id' => $group->public_id, 'name' => $group->name, 'offering' => $group->annualTrack->program->code])->values(),
            'teachers' => $session->teachers->map(fn (User $teacher) => ['id' => $teacher->public_id, 'name' => $teacher->name])->values(),
        ];
    }
}
