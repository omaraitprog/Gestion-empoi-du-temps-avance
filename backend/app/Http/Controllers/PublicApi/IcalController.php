<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Services\PublicApi\IcalFeedService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class IcalController extends Controller
{
    public function __construct(private readonly IcalFeedService $ical) {}

    public function show(Request $request): Response
    {
        $validated = $request->validate([
            'offering' => ['nullable', 'string'],
            'group' => ['nullable', 'string'],
            'teacher' => ['nullable', 'string'],
            'room' => ['nullable', 'string'],
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d'],
        ]);

        $body = $this->ical->feed(
            $validated['offering'] ?? null,
            $validated['group'] ?? null,
            $validated['teacher'] ?? null,
            $validated['room'] ?? null,
            $validated['from'],
            $validated['to'],
        );

        $filename = 'emploi-du-temps-'.$validated['from'].'.ics';

        return response($body, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'public, max-age=300',
        ]);
    }
}
