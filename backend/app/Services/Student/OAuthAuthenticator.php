<?php

namespace App\Services\Student;

/**
 * Emplacement prévu pour un futur SSO institutionnel (option A).
 * Non implémenté en v1 : l'identité repose sur OneTimeCodeAuthenticator.
 */
class OAuthAuthenticator implements StudentAuthenticator
{
    public function requestCode(string $email): array
    {
        throw new \RuntimeException('SSO non disponible en v1.');
    }

    public function verifyCode(string $email, string $code): array
    {
        throw new \RuntimeException('SSO non disponible en v1.');
    }
}
