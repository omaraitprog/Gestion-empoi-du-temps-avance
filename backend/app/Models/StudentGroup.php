<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StudentGroup extends Model
{
    use HasPublicUlid;

    protected $fillable = ['public_id', 'annual_track_id', 'parent_id', 'name', 'kind', 'size', 'active'];

    protected function casts(): array { return ['size' => 'integer', 'active' => 'boolean']; }

    public function annualTrack(): BelongsTo { return $this->belongsTo(AnnualTrack::class); }
    public function parent(): BelongsTo { return $this->belongsTo(self::class, 'parent_id'); }
    public function children(): HasMany { return $this->hasMany(self::class, 'parent_id'); }
}
