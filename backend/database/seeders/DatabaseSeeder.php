<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Compte réservé au développement local. Jamais créé en production.
     * Le rôle est attribué explicitement : aucun rôle par défaut en base.
     */
    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }

        $this->call(DevelopmentAdminSeeder::class);
        $this->call(PilotDataSeeder::class);
        $this->call(VisitorPublicSeeder::class);
    }
}
