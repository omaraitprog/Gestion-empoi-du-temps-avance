<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Module extends Model
{
    use HasPublicUlid;

    protected $fillable = ['public_id', 'code', 'title', 'active'];

    protected function casts(): array { return ['active' => 'boolean']; }

    public function annualTracks(): BelongsToMany { return $this->belongsToMany(AnnualTrack::class); }
}
