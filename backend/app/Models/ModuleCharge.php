<?php

namespace App\Models;

use App\Enums\SeanceType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ModuleCharge extends Model
{
    protected $fillable = [
        'module_id',
        'type',
        'volume_total_h',
        'heures_par_semaine',
        'creneaux_par_semaine',
        'necessite_groupes',
    ];

    protected function casts(): array
    {
        return [
            'type' => SeanceType::class,
            'volume_total_h' => 'decimal:2',
            'heures_par_semaine' => 'decimal:2',
            'creneaux_par_semaine' => 'integer',
            'necessite_groupes' => 'boolean',
        ];
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }
}
