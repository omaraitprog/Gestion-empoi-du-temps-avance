<?php

namespace App\Models;

use App\Enums\SeanceType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EnseignantModule extends Model
{
    protected $fillable = [
        'enseignant_id',
        'module_id',
        'type',
        'groupe_id',
    ];

    protected function casts(): array
    {
        return [
            'type' => SeanceType::class,
        ];
    }

    public function enseignant(): BelongsTo
    {
        return $this->belongsTo(Enseignant::class);
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    public function groupe(): BelongsTo
    {
        return $this->belongsTo(Groupe::class);
    }
}
