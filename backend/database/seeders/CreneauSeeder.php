<?php

namespace Database\Seeders;

use App\Models\Creneau;
use Illuminate\Database\Seeder;

class CreneauSeeder extends Seeder
{
    public function run(): void
    {
        $creneaux = [
            ['numero' => 1, 'heure_debut' => '08:30:00', 'heure_fin' => '10:15:00', 'ouvert_samedi' => true],
            ['numero' => 2, 'heure_debut' => '10:30:00', 'heure_fin' => '12:15:00', 'ouvert_samedi' => true],
            ['numero' => 3, 'heure_debut' => '14:30:00', 'heure_fin' => '16:15:00', 'ouvert_samedi' => false],
            ['numero' => 4, 'heure_debut' => '16:30:00', 'heure_fin' => '18:15:00', 'ouvert_samedi' => false],
        ];

        foreach ($creneaux as $creneau) {
            Creneau::query()->updateOrCreate(
                ['numero' => $creneau['numero']],
                $creneau
            );
        }
    }
}
