<?php

namespace App\Services\Student;

interface StudentAuthenticator
{
    /**
     * @return array{message: string}
     */
    public function requestCode(string $email): array;

    /**
     * @return array<string, mixed>
     */
    public function verifyCode(string $email, string $code): array;
}
