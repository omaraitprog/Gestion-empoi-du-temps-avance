<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Semestre extends Model
{
    protected $fillable = [
        'niveau_id',
        'annee_universitaire_id',
        'numero',
        'date_debut',
        'date_fin',
    ];

    protected function casts(): array
    {
        return [
            'numero' => 'integer',
            'date_debut' => 'date',
            'date_fin' => 'date',
        ];
    }

    public function niveau(): BelongsTo
    {
        return $this->belongsTo(Niveau::class);
    }

    public function anneeUniversitaire(): BelongsTo
    {
        return $this->belongsTo(AnneeUniversitaire::class);
    }

    public function modules(): HasMany
    {
        return $this->hasMany(Module::class);
    }
}
