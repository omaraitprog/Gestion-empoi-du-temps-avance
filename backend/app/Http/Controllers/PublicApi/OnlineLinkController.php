<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Lien en ligne réservé aux étudiants connectés (US-27).
 */
class OnlineLinkController extends Controller
{
    public function show(Request $request, string $announcement): JsonResponse
    {
        abort_unless($request->user()?->hasRole(UserRole::STUDENT), 403, 'Lien réservé aux étudiants connectés.');

        $item = Announcement::query()
            ->where('public_id', $announcement)
            ->where('status', Announcement::STATUS_VALIDATED)
            ->with(['author', 'annualTrack.program'])
            ->firstOrFail();

        if ($item->type !== 'online' || ! $item->online_url) {
            return response()->json(['message' => 'Aucun lien en ligne pour cet avis.'], 404);
        }

        return response()->json([
            'id' => $item->public_id,
            'online_url' => $item->online_url,
            'teacher' => $item->author->name,
            'program' => $item->annualTrack->program->code,
        ]);
    }
}
