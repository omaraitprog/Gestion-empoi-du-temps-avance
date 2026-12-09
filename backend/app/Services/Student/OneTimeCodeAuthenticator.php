<?php

namespace App\Services\Student;

use App\Mail\StudentLoginCodeMail;
use App\Models\StudentLoginCode;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class OneTimeCodeAuthenticator implements StudentAuthenticator
{
    public const DOMAIN = '@edu.uiz.ac.ma';

    public const MAX_ATTEMPTS = 5;

    public const TTL_MINUTES = 10;

    public const CODE_LENGTH = 4;

    public function requestCode(string $email): array
    {
        $email = $this->normalize($email);
        $this->assertDomain($email);

        $plain = str_pad((string) random_int(0, 9999), self::CODE_LENGTH, '0', STR_PAD_LEFT);
        StudentLoginCode::query()->where('email', $email)->whereNull('consumed_at')->delete();
        StudentLoginCode::query()->create([
            'email' => $email,
            'code_hash' => Hash::make($plain),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(self::TTL_MINUTES),
        ]);

        try {
            Mail::to($email)->send(new StudentLoginCodeMail($plain, self::TTL_MINUTES));
        } catch (Throwable $e) {
            report($e);
            throw ValidationException::withMessages([
                'email' => 'Impossible d’envoyer le code pour le moment. Réessayez plus tard.',
            ]);
        }

        return ['message' => 'Si l’adresse est valide, un code a été envoyé.'];
    }

    public function verifyCode(string $email, string $code): array
    {
        $email = $this->normalize($email);
        $this->assertDomain($email);
        $code = preg_replace('/\s+/', '', $code) ?? '';

        $record = StudentLoginCode::query()
            ->where('email', $email)
            ->whereNull('consumed_at')
            ->latest('id')
            ->first();

        if (! $record || $record->isExpired()) {
            throw ValidationException::withMessages(['code' => 'Code incorrect ou expiré.']);
        }
        if ($record->attempts >= self::MAX_ATTEMPTS) {
            throw ValidationException::withMessages(['code' => 'Trop de tentatives. Demandez un nouveau code.']);
        }
        if (! Hash::check($code, $record->code_hash)) {
            $record->increment('attempts');
            throw ValidationException::withMessages(['code' => 'Code incorrect ou expiré.']);
        }

        $record->forceFill(['consumed_at' => now()])->save();

        $user = User::query()->firstOrCreate(
            ['email' => $email],
            [
                'name' => $this->displayName($email),
                // Mot de passe aléatoire interne : jamais le mot de passe de l'école (US-26).
                'password' => Hash::make(Str::random(64)),
                'active' => true,
            ]
        );

        if (! $user->active) {
            throw ValidationException::withMessages([
                'email' => 'Ce compte étudiant est désactivé.',
            ]);
        }

        if (! $user->hasRole(UserRole::STUDENT)) {
            $user->assignRole(UserRole::STUDENT);
        }

        Auth::guard('web')->login($user);
        $request = request();
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return $user->fresh()->load('roles.department')->toAuthArray();
    }

    private function normalize(string $email): string
    {
        return strtolower(trim($email));
    }

    private function assertDomain(string $email): void
    {
        if (! str_ends_with($email, self::DOMAIN)) {
            throw ValidationException::withMessages([
                'email' => 'Utilisez une adresse se terminant par '.self::DOMAIN.'.',
            ]);
        }
    }

    private function displayName(string $email): string
    {
        $local = explode('@', $email)[0] ?? 'etudiant';

        return collect(preg_split('/[._-]+/', $local) ?: [])
            ->filter()
            ->map(fn ($part) => Str::ucfirst($part))
            ->implode(' ') ?: 'Étudiant';
    }
}
