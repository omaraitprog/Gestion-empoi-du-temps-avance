<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Services\PublicApi\FreeRoomSearchService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FreeRoomController extends Controller
{
    public function __construct(private readonly FreeRoomSearchService $search) {}

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'start' => ['required', 'date_format:H:i'],
            'end' => ['required', 'date_format:H:i'],
            'min_capacity' => ['nullable', 'integer', 'min:1'],
            'type' => ['nullable', 'string', 'max:40'],
            'building' => ['nullable', 'string', 'max:80'],
        ]);

        $payload = $this->search->search(
            $validated['date'],
            $validated['start'],
            $validated['end'],
            isset($validated['min_capacity']) ? (int) $validated['min_capacity'] : null,
            $validated['type'] ?? null,
            $validated['building'] ?? null,
        );

        return response()->json($payload);
    }
}
