<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AnnualTrack;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AnnouncementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'offering' => ['nullable', 'string'],
        ]);

        $query = Announcement::query()
            ->where('status', Announcement::STATUS_VALIDATED)
            ->with(['author', 'annualTrack.program', 'room'])
            ->orderByDesc('occurrence_date')
            ->orderByDesc('id');

        if (! empty($validated['offering'])) {
            $track = AnnualTrack::query()->where('public_id', $validated['offering'])->first();
            if (! $track) {
                return response()->json(['message' => 'Parcours introuvable.'], 404);
            }
            $query->where('annual_track_id', $track->id);
        }

        $data = $query->get()->map(fn (Announcement $item) => [
            'id' => $item->public_id,
            'type' => $item->type,
            'body' => $item->body,
            'occurrence_date' => $item->occurrence_date->toDateString(),
            'start_time' => $item->start_time ? substr((string) $item->start_time, 0, 5) : null,
            'end_time' => $item->end_time ? substr((string) $item->end_time, 0, 5) : null,
            'teacher' => $item->author->name,
            'program' => $item->annualTrack->program->code,
            'room' => $item->room?->name,
            // online_url volontairement absent (US-27)
        ]);

        return response()->json(['data' => $data]);
    }
}
