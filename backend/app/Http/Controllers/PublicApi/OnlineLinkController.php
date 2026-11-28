<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Lien en ligne réservé aux utilisateurs authentifiés (étudiant / personnel).
 */
class OnlineLinkController extends Controller
{
    public function show(Request $request, string $announcement): JsonResponse
    {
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
