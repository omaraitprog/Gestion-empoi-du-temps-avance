<?php

namespace App\Http\Controllers;

use App\Http\Requests\VersionCreateRequest;
use App\Http\Requests\VersionPublishRequest;
use App\Http\Requests\VersionRejectRequest;
use App\Models\AnnualTrack;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\TimetableVersionTransition;
use App\Models\User;
use App\Models\UserRole;
use App\Scheduling\Conflict;
use App\Scheduling\ConflictDetector;
use App\Scheduling\CandidateSession;
use App\Services\PublicApi\PublicTimetableService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class VersionWorkflowController extends Controller
{
    public function __construct(private readonly ConflictDetector $conflictDetector) {}

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'annual_track_id' => ['nullable', 'string', 'exists:annual_tracks,public_id'],
            'status' => ['nullable', 'in:draft,submitted,published,archived'],
        ]);

        $actor = $request->user();
        $query = TimetableVersion::query()
            ->with(['annualTrack.program', 'creator', 'transitions.actor'])
            ->orderByDesc('number')
            ->orderByDesc('id');

        if (! empty($data['annual_track_id'])) {
            $track = AnnualTrack::query()->with('program')->where('public_id', $data['annual_track_id'])->firstOrFail();
            $this->authorizeTrack($actor, $track);
            $query->where('annual_track_id', $track->id);
        } elseif (! $actor->isAdmin()) {
            $departmentIds = $actor->roles()->where('role', UserRole::COORDINATOR)->pluck('department_id');
            $query->whereHas('annualTrack.program', fn ($programs) => $programs->whereIn('department_id', $departmentIds));
        }

        if (! empty($data['status'])) {
            $query->where('status', $data['status']);
        }

        return response()->json([
            'data' => $query->get()->map(fn (TimetableVersion $version) => $this->serialize($version))->values(),
        ]);
    }

    public function show(Request $request, string $version): JsonResponse
    {
        $item = TimetableVersion::query()
            ->with(['annualTrack.program', 'creator', 'transitions.actor', 'sessions.module', 'sessions.room', 'sessions.groups', 'sessions.teachers'])
            ->where('public_id', $version)
            ->firstOrFail();
        $this->authorizeTrack($request->user(), $item->annualTrack);

        $payload = $this->serialize($item);
        $payload['sessions'] = $item->sessions->map(fn (TimetableSession $session) => [
            'id' => $session->public_id,
            'type' => $session->type,
            'category' => $session->category,
            'kind' => $session->kind,
            'day_of_week' => $session->day_of_week,
            'event_date' => $session->event_date?->toDateString(),
            'start_time' => substr((string) $session->start_time, 0, 5),
            'end_time' => substr((string) $session->end_time, 0, 5),
            'module' => $session->module?->title,
            'room' => $session->room?->name,
            'groups' => $session->groups->pluck('name')->values(),
            'teachers' => $session->teachers->pluck('name')->values(),
        ])->values();

        return response()->json(['data' => $payload]);
    }

    public function store(VersionCreateRequest $request): JsonResponse
    {
        $data = $request->validated();
        $track = AnnualTrack::query()->with('program')->where('public_id', $data['annual_track_id'])->firstOrFail();
        $this->authorizeTrack($request->user(), $track);

        $version = DB::transaction(function () use ($data, $track, $request) {
            $lockedTrack = AnnualTrack::query()->whereKey($track->id)->lockForUpdate()->firstOrFail();
            $number = (int) $lockedTrack->versions()->max('number') + 1;
            $published = $data['copy_published'] ?? false
                ? $lockedTrack->publishedVersion()->with('sessions.groups', 'sessions.teachers')->first()
                : null;

            $version = $lockedTrack->versions()->create([
                'number' => $number,
                'status' => TimetableVersion::STATUS_DRAFT,
                'created_by' => $request->user()->id,
                'reason' => $data['reason'] ?? null,
            ]);

            if ($published) {
                foreach ($published->sessions as $sourceSession) {
                    $copy = $sourceSession->replicate();
                    $copy->public_id = null;
                    $copy->timetable_version_id = $version->id;
                    $copy->save();
                    $copy->groups()->sync($sourceSession->groups->modelKeys());
                    $copy->teachers()->sync($sourceSession->teachers->modelKeys());
                }
            }

            $this->recordTransition($version, null, TimetableVersion::STATUS_DRAFT, $request->user(), $data['reason'] ?? 'Création du brouillon');

            return $version->load('transitions.actor');
        }, 3);

        return response()->json(['data' => $this->serialize($version)], 201);
    }

    public function submit(Request $request, string $version): JsonResponse
    {
        $item = $this->findVersion($version);
        $this->authorizeTrack($request->user(), $item->annualTrack);

        DB::transaction(function () use ($item, $request) {
            $sessions = $this->versionSessions($item);
            $this->lockSessionResources($sessions);
            $lockedVersion = TimetableVersion::query()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedVersion->status === TimetableVersion::STATUS_DRAFT, 409, 'Seul un brouillon peut être soumis.');
            $this->assertConflictFree($sessions);

            $lockedVersion->update(['status' => TimetableVersion::STATUS_SUBMITTED]);
            $this->recordTransition($lockedVersion, TimetableVersion::STATUS_DRAFT, TimetableVersion::STATUS_SUBMITTED, $request->user(), 'Soumission pour validation');
        }, 3);

        return response()->json(['data' => $this->serialize($item->fresh()->load('transitions.actor'))]);
    }

    public function publish(VersionPublishRequest $request, string $version): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403);
        $data = $request->validated();
        $item = $this->findVersion($version);

        DB::transaction(function () use ($item, $data, $request) {
            $track = AnnualTrack::query()->whereKey($item->annual_track_id)->lockForUpdate()->firstOrFail();
            $sessions = $this->versionSessions($item);
            $this->lockSessionResources($sessions);
            $lockedVersion = TimetableVersion::query()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedVersion->status === TimetableVersion::STATUS_SUBMITTED, 409, 'Seule une version soumise peut être publiée.');
            $this->assertConflictFree($sessions);

            $previousVersions = $track->versions()->where('status', TimetableVersion::STATUS_PUBLISHED)
                ->where('id', '!=', $lockedVersion->id)->lockForUpdate()->get();
            foreach ($previousVersions as $previous) {
                $previous->update(['status' => TimetableVersion::STATUS_ARCHIVED]);
                $this->recordTransition(
                    $previous,
                    TimetableVersion::STATUS_PUBLISHED,
                    TimetableVersion::STATUS_ARCHIVED,
                    $request->user(),
                    'Remplacée par la version '.$lockedVersion->number,
                );
            }
            $lockedVersion->update([
                'status' => TimetableVersion::STATUS_PUBLISHED,
                'effective_from' => $data['effective_from'],
                'reason' => $data['reason'],
            ]);
            $this->recordTransition($lockedVersion, TimetableVersion::STATUS_SUBMITTED, TimetableVersion::STATUS_PUBLISHED, $request->user(), $data['reason']);
        }, 3);

        $published = $item->fresh()->load('transitions.actor');
        PublicTimetableService::invalidateForVersion($published);

        return response()->json(['data' => $this->serialize($published)]);
    }

    public function reject(VersionRejectRequest $request, string $version): JsonResponse
    {
        $item = $this->findVersion($version);
        $this->authorizeTrack($request->user(), $item->annualTrack);
        $comment = $request->validated()['comment'];

        DB::transaction(function () use ($item, $request, $comment) {
            $lockedVersion = TimetableVersion::query()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedVersion->status === TimetableVersion::STATUS_SUBMITTED, 409, 'Seule une version soumise peut être refusée.');
            $lockedVersion->update(['status' => TimetableVersion::STATUS_DRAFT]);
            $this->recordTransition($lockedVersion, TimetableVersion::STATUS_SUBMITTED, TimetableVersion::STATUS_DRAFT, $request->user(), $comment);
        }, 3);

        return response()->json(['data' => $this->serialize($item->fresh()->load('transitions.actor'))]);
    }

    private function findVersion(string $publicId): TimetableVersion
    {
        return TimetableVersion::query()->with('annualTrack.program')->where('public_id', $publicId)->firstOrFail();
    }

    private function authorizeTrack(User $actor, AnnualTrack $track): void
    {
        if (! $actor->isAdmin()) {
            abort_unless($actor->hasRole(UserRole::COORDINATOR, (int) $track->program->department_id), 403, 'Vous ne pouvez gérer que les parcours de votre département.');
        }
    }

    /** @return \Illuminate\Database\Eloquent\Collection<int, TimetableSession> */
    private function versionSessions(TimetableVersion $version): \Illuminate\Database\Eloquent\Collection
    {
        return $version->sessions()->with([
            'version.annualTrack.program', 'groups.annualTrack.program', 'groups.parent',
            'teachers', 'room', 'module',
        ])->orderBy('id')->get();
    }

    /** @param \Illuminate\Database\Eloquent\Collection<int, TimetableSession> $sessions */
    private function assertConflictFree($sessions): void
    {
        $conflicts = [];
        foreach ($sessions as $session) {
            foreach ($this->conflictDetector->detect(CandidateSession::fromModel($session)) as $conflict) {
                if ($conflict->severity !== Conflict::SEVERITY_ERROR) {
                    continue;
                }
                $key = implode('|', [$session->public_id, $conflict->type, $conflict->resourceId, $conflict->conflictingSessionId, json_encode($conflict->period)]);
                $conflicts[$key] = ['candidate_session_id' => $session->public_id] + $conflict->toArray();
            }
        }

        if ($conflicts !== []) {
            abort(response()->json([
                'message' => 'La version contient des conflits et ne peut pas changer d’état.',
                'conflicts' => array_values($conflicts),
            ], 409));
        }
    }

    /** @param \Illuminate\Database\Eloquent\Collection<int, TimetableSession> $sessions */
    private function lockSessionResources($sessions): void
    {
        $roomIds = $sessions->pluck('room_id')->filter()->unique()->sort()->values();
        if ($roomIds->isNotEmpty()) Room::query()->whereIn('id', $roomIds)->orderBy('id')->lockForUpdate()->get();

        $teacherIds = $sessions->flatMap(fn (TimetableSession $session) => $session->teachers->modelKeys())->unique()->sort()->values();
        if ($teacherIds->isNotEmpty()) User::query()->whereIn('id', $teacherIds)->orderBy('id')->lockForUpdate()->get();

        $groupIds = $sessions->flatMap(fn (TimetableSession $session) => $session->groups->modelKeys())->unique()->sort()->values();
        if ($groupIds->isNotEmpty()) StudentGroup::query()->whereIn('id', $groupIds)->orderBy('id')->lockForUpdate()->get();
    }

    private function recordTransition(TimetableVersion $version, ?string $from, string $to, User $actor, ?string $reason): void
    {
        $version->transitions()->create([
            'from_status' => $from,
            'to_status' => $to,
            'actor_user_id' => $actor->id,
            'reason' => $reason,
        ]);
    }

    /** @return array<string, mixed> */
    private function serialize(TimetableVersion $version): array
    {
        $version->loadMissing(['annualTrack.program', 'creator', 'transitions.actor']);

        return [
            'id' => $version->public_id,
            'annual_track_id' => $version->annualTrack?->public_id,
            'program' => $version->annualTrack?->program?->code,
            'program_name' => $version->annualTrack?->program?->name,
            'number' => $version->number,
            'status' => $version->status,
            'effective_from' => $version->effective_from?->toDateString(),
            'reason' => $version->reason,
            'author' => $version->creator?->name,
            'transitions' => $version->transitions->map(fn (TimetableVersionTransition $transition) => [
                'from' => $transition->from_status,
                'to' => $transition->to_status,
                'actor' => $transition->actor?->name,
                'at' => $transition->created_at?->toISOString(),
                'reason' => $transition->reason,
            ])->values(),
        ];
    }
}
