<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Creneau extends Model
{
    protected $table = 'creneaux';

    protected $fillable = [
        'numero',
        'heure_debut',
        'heure_fin',
        'ouvert_samedi',
    ];

    protected function casts(): array
    {
        return [
            'numero' => 'integer',
            'ouvert_samedi' => 'boolean',
        ];
    }
}
