<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Module extends Model
{
    protected $fillable = ['code', 'title', 'active'];
    protected function casts(): array { return ['active' => 'boolean']; }
    public function annualTracks(): BelongsToMany { return $this->belongsToMany(AnnualTrack::class); }
}
