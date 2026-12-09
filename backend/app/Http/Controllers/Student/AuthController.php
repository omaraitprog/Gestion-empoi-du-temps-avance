<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserRole;
use App\Services\Auth\ApiTokenIssuer;
use App\Services\Student\StudentAuthenticator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        private readonly StudentAuthenticator $authenticator,
        private readonly ApiTokenIssuer $tokens,
    ) {}

    public function requestCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        return response()->json($this->authenticator->requestCode($validated['email']));
    }

    public function verifyCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'code' => ['required', 'string', 'digits:4'],
        ]);

        $userData = $this->authenticator->verifyCode($validated['email'], $validated['code']);
        $user = User::query()->findOrFail($userData['id']);

        if (! $user->active) {
            Auth::guard('web')->logout();
            throw ValidationException::withMessages([
                'email' => 'Ce compte étudiant est désactivé.',
            ]);
        }

        if (! $user->hasRole(UserRole::STUDENT)) {
            Auth::guard('web')->logout();
            throw ValidationException::withMessages([
                'email' => 'Aucun droit étudiant pour ce compte.',
            ]);
        }

        $accessToken = $this->tokens->issue($user);

        return response()->json([
            'token' => $accessToken->plainTextToken,
            'token_type' => 'Bearer',
            'expires_in_days' => ApiTokenIssuer::TTL_DAYS,
            'data' => $user->toAuthArray(),
        ]);
    }

    public function session(Request $request): JsonResponse
    {
        return response()->json([
            'ok' => true,
            'data' => $request->user()->toAuthArray(),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user) {
            $token = $user->currentAccessToken();
            if ($token && method_exists($token, 'delete')) {
                $token->delete();
            }
            $user->tokens()->where('name', ApiTokenIssuer::TOKEN_NAME)->delete();
        }

        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Déconnexion effectuée.']);
    }
}
