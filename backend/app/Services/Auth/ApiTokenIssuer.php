<?php

namespace App\Services\Auth;

use App\Models\User;
use Laravel\Sanctum\NewAccessToken;

class ApiTokenIssuer
{
    public const TOKEN_NAME = 'spa';

    public const TTL_DAYS = 30;

    public function issue(User $user): NewAccessToken
    {
        $user->tokens()->where('name', self::TOKEN_NAME)->delete();

        return $user->createToken(
            self::TOKEN_NAME,
            ['*'],
            now()->addDays(self::TTL_DAYS),
        );
    }
}
