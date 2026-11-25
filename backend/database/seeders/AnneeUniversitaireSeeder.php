<?php

namespace Database\Seeders;

use App\Models\AnneeUniversitaire;
use Illuminate\Database\Seeder;

class AnneeUniversitaireSeeder extends Seeder
{
    public function run(): void
    {
        AnneeUniversitaire::query()->updateOrCreate(
            ['libelle' => '2025-2026'],
            [
                'date_debut' => '2025-09-01',
                'date_fin' => '2026-07-31',
                'active' => true,
            ]
        );
    }
}
