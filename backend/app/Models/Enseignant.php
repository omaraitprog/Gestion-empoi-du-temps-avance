<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Enseignant extends Model
{
    protected $fillable = [
        'user_id',
        'departement_id',
        'max_creneaux_jour',
    ];

    protected function casts(): array
    {
        return [
            'max_creneaux_jour' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function departement(): BelongsTo
    {
        return $this->belongsTo(Departement::class);
    }

    public function enseignantModules(): HasMany
    {
        return $this->hasMany(EnseignantModule::class);
    }
}
