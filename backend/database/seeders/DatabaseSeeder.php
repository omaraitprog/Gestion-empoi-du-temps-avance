<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        User::query()->updateOrCreate(
            ['email' => 'admin@univ.local'],
            [
                'name' => 'Administrateur',
                'password' => Hash::make('password'),
                'role' => UserRole::Admin,
                'email_verified_at' => now(),
            ]
        );

        User::query()->updateOrCreate(
            ['email' => 'directeur@univ.local'],
            [
                'name' => 'Directeur',
                'password' => Hash::make('password'),
                'role' => UserRole::Directeur,
                'email_verified_at' => now(),
            ]
        );

        $this->call([
            CreneauSeeder::class,
            AnneeUniversitaireSeeder::class,
        ]);
    }
}
