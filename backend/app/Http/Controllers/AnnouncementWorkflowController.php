<?php

namespace App\Http\Controllers;

use App\Http\Requests\AnnouncementRejectRequest;
use App\Http\Requests\AnnouncementStoreRequest;
use App\Models\Announcement;
use App\Models\Room;
use App\Models\TimetableSession;
use App\Models\User;
use App\Models\UserRole;
use App\Scheduling\CandidateRoom;
use App\Scheduling\CandidateSession;
use App\Scheduling\Conflict;
use App\Scheduling\ConflictDetector;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AnnouncementWorkflowController extends Controller
{
    public function __construct(private readonly ConflictDetector $conflictDetector) {}

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'status' => ['nullable', 'in:proposed,validated,rejected'],
        ]);
        $actor = $request->user();
        $query = Announcement::query()->with([
            'author', 'annualTrack.program', 'room',
            'session.version.annualTrack.program', 'session.groups.annualTrack.program',
        ])->orderByDesc('created_at');

        if ($actor->isAdmin()) {
            // Administrators can review every department, including shared sessions.
        } elseif ($actor->hasRole(UserRole::COORDINATOR)) {
            $departmentIds = $actor->roles()->where('role', UserRole::COORDINATOR)->pluck('department_id');
            $query->whereHas('annualTrack.program', fn ($programs) => $programs->whereIn('department_id', $departmentIds));
        } else {
            $query->where('author_user_id', $actor->id);
        }

        if (isset($data['status'])) {
            $query->where('status', $data['status']);
        }

        $announcements = $query->get();
        if (! $actor->isAdmin() && $actor->hasRole(UserRole::COORDINATOR)) {
            $announcements = $announcements->filter(fn (Announcement $item) => ! $this->isCrossDepartment($item));
        }

        return response()->json(['data' => $announcements->map(fn (Announcement $item) => $this->serialize($item))->values()]);
    }

    public function store(AnnouncementStoreRequest $request): JsonResponse
    {
        $data = $request->validated();
        $teacher = $request->user();
        $session = TimetableSession::query()->with([
            'version.annualTrack.program', 'teachers', 'groups.annualTrack.program',
        ])->where('public_id', $data['session_id'])->firstOrFail();

        abort_unless($session->teachers->contains('id', $teacher->id), 403, 'Vous ne pouvez proposer un avis que sur une séance que vous enseignez.');

        $room = isset($data['room_id']) ? Room::query()->where('public_id', $data['room_id'])->where('active', true)->first() : null;
        if (isset($data['room_id']) && ! $room) {
            throw ValidationException::withMessages(['room_id' => 'La salle indiquée doit être active.']);
        }

        $warnings = $this->roomWarnings($session, $data, $room);
        $announcement = Announcement::query()->create([
            'author_user_id' => $teacher->id,
            'annual_track_id' => $session->version->annualTrack->id,
            'timetable_session_id' => $session->id,
            'type' => $data['type'],
            'occurrence_date' => $data['occurrence_date'],
            'start_time' => $data['start_time'] ?? null,
            'end_time' => $data['end_time'] ?? null,
            'room_id' => $room?->id,
            'body' => $data['body'],
            'online_url' => $data['online_url'] ?? null,
            'status' => Announcement::STATUS_PROPOSED,
        ]);

        return response()->json([
            'data' => $this->serialize($announcement->load(['author', 'annualTrack.program', 'room', 'session'])),
            'warnings' => $warnings,
        ], 201);
    }

    public function validateAnnouncement(Request $request, string $announcement): JsonResponse
    {
        $item = $this->findAnnouncement($announcement);
        $this->authorizeReview($request->user(), $item);

        DB::transaction(function () use ($item, $request) {
            $locked = Announcement::query()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            abort_unless($locked->status === Announcement::STATUS_PROPOSED, 409, 'Seul un avis proposé peut être validé.');
            $locked->update([
                'status' => Announcement::STATUS_VALIDATED,
                'validated_by' => $request->user()->id,
                'validated_at' => now(),
                'rejection_reason' => null,
            ]);
        });

        return response()->json(['data' => $this->serialize($this->findAnnouncement($announcement))]);
    }

    public function reject(AnnouncementRejectRequest $request, string $announcement): JsonResponse
    {
        $item = $this->findAnnouncement($announcement);
        $this->authorizeReview($request->user(), $item);
        $reason = $request->validated()['rejection_reason'];

        DB::transaction(function () use ($item, $reason) {
            $locked = Announcement::query()->whereKey($item->id)->lockForUpdate()->firstOrFail();
            abort_unless($locked->status === Announcement::STATUS_PROPOSED, 409, 'Seul un avis proposé peut être refusé.');
            $locked->update([
                'status' => Announcement::STATUS_REJECTED,
                'validated_by' => null,
                'validated_at' => null,
                'rejection_reason' => $reason,
            ]);
        });

        return response()->json(['data' => $this->serialize($this->findAnnouncement($announcement))]);
    }

    private function findAnnouncement(string $publicId): Announcement
    {
        return Announcement::query()->with([
            'author', 'annualTrack.program', 'room', 'validator',
            'session.version.annualTrack.program', 'session.groups.annualTrack.program',
        ])->where('public_id', $publicId)->firstOrFail();
    }

    private function authorizeReview(User $actor, Announcement $announcement): void
    {
        if ($actor->isAdmin()) {
            return;
        }

        abort_unless($actor->hasRole(UserRole::COORDINATOR), 403);
        abort_unless(! $this->isCrossDepartment($announcement), 403, 'Un avis lié à plusieurs départements doit être traité par un administrateur.');
        $departmentId = (int) $announcement->annualTrack->program->department_id;
        abort_unless($actor->hasRole(UserRole::COORDINATOR, $departmentId), 403, 'Vous ne pouvez traiter que les avis de votre département.');
    }

    private function isCrossDepartment(Announcement $announcement): bool
    {
        $departmentIds = collect([(int) $announcement->annualTrack->program->department_id]);
        foreach ($announcement->session?->groups ?? [] as $group) {
            $departmentIds->push((int) $group->annualTrack->program->department_id);
        }

        return $departmentIds->unique()->count() > 1;
    }

    /** @return list<array<string, mixed>> */
    private function roomWarnings(TimetableSession $session, array $data, ?Room $room): array
    {
        if (! $room || empty($data['start_time']) || empty($data['end_time']) || empty($data['occurrence_date'])) {
            return [];
        }

        $session->loadMissing('version.annualTrack.program');
        $candidate = new CandidateSession(
            id: $session->public_id,
            kind: TimetableSession::KIND_ONE_OFF,
            category: $session->category,
            dayOfWeek: null,
            eventDate: $data['occurrence_date'],
            validFrom: null,
            validTo: null,
            startTime: $data['start_time'],
            endTime: $data['end_time'],
            mode: TimetableSession::MODE_ONSITE,
            room: new CandidateRoom($room->public_id, $room->capacity, $room->type, $room->name),
            ownerTrackId: $session->version->annualTrack->id,
            ownerDepartmentId: $session->version->annualTrack->program->department_id,
            ownerVersionId: $session->timetable_version_id,
        );

        return array_map(function (Conflict $conflict): array {
            $warning = $conflict->toArray();
            $warning['severity'] = Conflict::SEVERITY_WARNING;
            $warning['message'] = 'Attention : '.$conflict->message;

            return $warning;
        }, array_values(array_filter(
            $this->conflictDetector->detect($candidate),
            fn (Conflict $conflict) => $conflict->type === ConflictDetector::ROOM,
        )));
    }

    /** @return array<string, mixed> */
    private function serialize(Announcement $announcement): array
    {
        $announcement->loadMissing([
            'author', 'annualTrack.program', 'room', 'validator',
            'session.groups.annualTrack.program',
        ]);

        return [
            'id' => $announcement->public_id,
            'type' => $announcement->type,
            'body' => $announcement->body,
            'occurrence_date' => $announcement->occurrence_date?->toDateString(),
            'start_time' => $announcement->start_time ? substr((string) $announcement->start_time, 0, 5) : null,
            'end_time' => $announcement->end_time ? substr((string) $announcement->end_time, 0, 5) : null,
            'status' => $announcement->status,
            'program' => $announcement->annualTrack->program->code,
            'session_id' => $announcement->session?->public_id,
            'room' => $announcement->room?->name,
            'author' => ['id' => $announcement->author->public_id, 'name' => $announcement->author->name],
            'validated_by' => $announcement->validator?->name,
            'validated_at' => $announcement->validated_at?->toISOString(),
            'rejection_reason' => $announcement->rejection_reason,
            'inter_department' => $this->isCrossDepartment($announcement),
            // Never return online_url here; the student-only endpoint owns that field.
        ];
    }
}
