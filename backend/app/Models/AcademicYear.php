<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademicYear extends Model
{
    protected $fillable = ['label', 'starts_on', 'ends_on', 'active'];

    protected function casts(): array
    {
        return ['starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d', 'active' => 'boolean'];
    }

    public function annualTracks(): HasMany
    {
        return $this->hasMany(AnnualTrack::class);
    }
}
