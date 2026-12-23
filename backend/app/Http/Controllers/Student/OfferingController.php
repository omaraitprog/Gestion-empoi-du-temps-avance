<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\AnnualTrack;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class OfferingController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'offering' => ['required', 'string'],
        ]);

        if ($user->annual_track_id) {
            throw ValidationException::withMessages([
                'offering' => 'Votre filière est déjà enregistrée et ne peut plus être modifiée.',
            ]);
        }

        $track = AnnualTrack::query()
            ->with('program')
            ->where('public_id', $validated['offering'])
            ->where('active', true)
            ->whereHas('publishedVersion')
            ->first();

        if (! $track) {
            throw ValidationException::withMessages([
                'offering' => 'Parcours introuvable ou non publié.',
            ]);
        }

        $user->forceFill(['annual_track_id' => $track->id])->save();

        return response()->json([
            'data' => $user->fresh()->load(['roles.department', 'annualTrack.program'])->toAuthArray(),
        ]);
    }
}
