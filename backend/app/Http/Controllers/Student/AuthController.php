<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\ApiTokenIssuer;
use App\Services\Student\OneTimeCodeAuthenticator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function __construct(
        private readonly OneTimeCodeAuthenticator $authenticator,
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
            'code' => ['required', 'string'],
        ]);

        $userData = $this->authenticator->verifyCode($validated['email'], $validated['code']);
        $user = User::query()->findOrFail($userData['id']);
        $accessToken = $this->tokens->issue($user);

        return response()->json([
            'token' => $accessToken->plainTextToken,
            'token_type' => 'Bearer',
            'expires_in_days' => ApiTokenIssuer::TTL_DAYS,
            'data' => $userData,
        ]);
    }
}
