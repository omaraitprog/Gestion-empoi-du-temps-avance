<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Services\PublicApi\PublicTimetableService;
use Illuminate\Http\JsonResponse;

class OfferingController extends Controller
{
    public function __construct(private readonly PublicTimetableService $timetable) {}

    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->timetable->offerings()]);
    }
}
