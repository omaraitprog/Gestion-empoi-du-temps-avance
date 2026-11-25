<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Module extends Model
{
    protected $fillable = ['semestre_id', 'code', 'intitule'];

    public function semestre(): BelongsTo
    {
        return $this->belongsTo(Semestre::class);
    }

    public function charges(): HasMany
    {
        return $this->hasMany(ModuleCharge::class);
    }

    public function enseignantModules(): HasMany
    {
        return $this->hasMany(EnseignantModule::class);
    }
}
