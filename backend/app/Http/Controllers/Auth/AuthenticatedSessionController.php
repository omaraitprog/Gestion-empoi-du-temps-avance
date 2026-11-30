<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Services\Auth\ApiTokenIssuer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\PersonalAccessToken;

class AuthenticatedSessionController extends Controller
{
    public function __construct(private readonly ApiTokenIssuer $tokens) {}

    /**
     * Authentifie le personnel et renvoie un jeton Bearer (Sanctum).
     */
    public function store(LoginRequest $request): JsonResponse
    {
        $request->authenticate();

        $request->session()->regenerate();

        $user = $request->user();
        $accessToken = $this->tokens->issue($user);

        return response()->json([
            'token' => $accessToken->plainTextToken,
            'token_type' => 'Bearer',
            'expires_in_days' => ApiTokenIssuer::TTL_DAYS,
            'user' => $user->toAuthArray(),
        ]);
    }

    /**
     * Révoque le jeton Bearer courant et invalide la session cookie.
     */
    public function destroy(Request $request): Response
    {
        $user = $request->user();

        if ($user) {
            $current = $user->currentAccessToken();
            if ($current instanceof PersonalAccessToken) {
                $current->delete();
            }

            Auth::guard('web')->logout();
        }

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }
}
