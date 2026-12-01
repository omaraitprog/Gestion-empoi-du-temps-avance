<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Database\Seeder;

class DevelopmentAdminSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) return;

        foreach ([
            'Génie Bio-Industriel',
            'Génie Électrique',
            'Génie Informatique',
            'Techniques de communication et de commercialisation',
            'Techniques de Management',
        ] as $name) {
            Department::firstOrCreate(['name' => $name]);
        }

        $admin = User::query()->updateOrCreate(
            ['email' => 'admin@univ.local'],
            ['name' => 'Administrateur', 'password' => 'password', 'active' => true, 'email_verified_at' => now()]
        );
        $admin->assignRole(UserRole::ADMIN);

        $gi = Department::query()->where('name', 'Génie Informatique')->firstOrFail();

        $teacher = User::query()->updateOrCreate(
            ['email' => 'enseignant01@uiz.ac.ma'],
            ['name' => 'Enseignant pilote 01', 'password' => 'password', 'active' => true, 'email_verified_at' => now()]
        );
        $teacher->assignRole(UserRole::TEACHER, $gi->id);

        $coordinator = User::query()->updateOrCreate(
            ['email' => 'coordinateur.gi@uiz.ac.ma'],
            ['name' => 'Coordinateur GI', 'password' => 'password', 'active' => true, 'email_verified_at' => now()]
        );
        $coordinator->assignRole(UserRole::COORDINATOR, $gi->id);
    }
}
