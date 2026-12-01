<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Room;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\UserRole;
use App\Services\PublicApi\OccurrenceExpander;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class PlanningController extends Controller
{
    public function __construct(private readonly OccurrenceExpander $expander) {}

    public function show(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_unless($actor->hasRole(UserRole::TEACHER), 403);

        $validated = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d'],
        ]);

        $from = Carbon::parse($validated['from'])->startOfDay();
        $to = Carbon::parse($validated['to'])->startOfDay();
        if ($to->lt($from)) {
            throw ValidationException::withMessages([
                'to' => ['La date de fin doit être postérieure ou égale à la date de début.'],
            ]);
        }
        if ($from->diffInDays($to) > 31) {
            throw ValidationException::withMessages([
                'to' => ['La période demandée ne peut pas dépasser 31 jours.'],
            ]);
        }

        $versions = TimetableVersion::query()
            ->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->whereHas('sessions.teachers', fn ($q) => $q->where('users.id', $actor->id))
            ->with([
                'annualTrack.program',
                'sessions' => fn ($q) => $q->whereHas('teachers', fn ($teachers) => $teachers->where('users.id', $actor->id))
                    ->with(['module', 'room', 'groups', 'teachers', 'version.annualTrack.program']),
            ])
            ->orderByDesc('effective_from')
            ->get();

        $sessions = $versions->flatMap(function (TimetableVersion $version) {
            $version->sessions->each(fn (TimetableSession $session) => $session->setRelation('version', $version));

            return $version->sessions;
        })->unique('id')->values();

        $occurrences = $this->expander->expandSessions(
            $sessions,
            $from,
            $to,
            null,
            $actor->public_id,
            null,
        );

        return response()->json([
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'teacher' => [
                'id' => $actor->public_id,
                'name' => $actor->name,
            ],
            'sessions' => $sessions->map(fn (TimetableSession $session) => [
                'id' => $session->public_id,
                'module' => $session->module->title,
                'type' => $session->type,
                'program' => $session->version->annualTrack->program->code,
                'kind' => $session->kind,
                'day_of_week' => $session->day_of_week,
                'event_date' => $session->event_date?->toDateString(),
                'start_time' => substr((string) $session->start_time, 0, 5),
                'end_time' => substr((string) $session->end_time, 0, 5),
                'mode' => $session->mode,
                'room' => $session->room?->name,
            ])->values(),
            'rooms' => Room::query()->where('active', true)->orderBy('name')->get(['public_id', 'name'])->map(fn (Room $room) => [
                'id' => $room->public_id,
                'name' => $room->name,
            ])->values(),
            'occurrences' => $occurrences,
        ]);
    }
}
