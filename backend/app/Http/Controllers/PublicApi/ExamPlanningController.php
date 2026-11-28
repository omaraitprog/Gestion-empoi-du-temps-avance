<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Models\AnnualTrack;
use App\Models\CalendarPeriod;
use App\Models\TimetableSession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExamPlanningController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'offering' => ['nullable', 'string'],
        ]);

        $periods = CalendarPeriod::query()
            ->whereIn('type', [CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE])
            ->orderBy('start_date')
            ->get()
            ->map(fn (CalendarPeriod $period) => [
                'id' => $period->public_id,
                'type' => $period->type,
                'label' => $period->label,
                'start_date' => $period->start_date->toDateString(),
                'end_date' => $period->end_date->toDateString(),
            ]);

        $sessionsQuery = TimetableSession::query()
            ->whereIn('category', [TimetableSession::CATEGORY_DS, TimetableSession::CATEGORY_RETAKE])
            ->whereHas('version', fn ($q) => $q->where('status', 'published'))
            ->with(['module', 'room', 'teachers', 'groups', 'version.annualTrack.program'])
            ->orderBy('event_date')
            ->orderBy('start_time');

        if (! empty($validated['offering'])) {
            $track = AnnualTrack::query()->where('public_id', $validated['offering'])->first();
            if (! $track) {
                return response()->json(['message' => 'Parcours introuvable.'], 404);
            }
            $sessionsQuery->whereHas('version', fn ($q) => $q->where('annual_track_id', $track->id));
        }

        $exams = $sessionsQuery->get()->map(fn (TimetableSession $session) => [
            'id' => $session->public_id,
            'category' => $session->category,
            'module' => $session->module->title,
            'date' => optional($session->event_date)->toDateString(),
            'start' => substr((string) $session->start_time, 0, 5),
            'end' => substr((string) $session->end_time, 0, 5),
            'room' => $session->room?->name,
            'teachers' => $session->teachers->pluck('name')->values(),
            'groups' => $session->groups->pluck('name')->values(),
            'program' => $session->version->annualTrack->program->code,
            'offering_id' => $session->version->annualTrack->public_id,
        ]);

        return response()->json([
            'periods' => $periods,
            'exams' => $exams,
        ]);
    }
}
