<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Services\PublicApi\PublicTimetableService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TimetableController extends Controller
{
    public function __construct(private readonly PublicTimetableService $timetable) {}

    public function show(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'offering' => ['nullable', 'string'],
            'group' => ['nullable', 'string'],
            'teacher' => ['nullable', 'string'],
            'room' => ['nullable', 'string'],
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d'],
        ]);

        $payload = $this->timetable->timetable(
            $validated['offering'] ?? null,
            $validated['group'] ?? null,
            $validated['teacher'] ?? null,
            $validated['room'] ?? null,
            $validated['from'],
            $validated['to'],
        );

        return response()->json($payload);
    }
}
