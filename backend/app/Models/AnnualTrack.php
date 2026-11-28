<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class AnnualTrack extends Model
{
    use HasPublicUlid;

    public const REGIMES = ['initial', 'arranged'];

    protected $fillable = ['public_id', 'program_id', 'academic_year_id', 'semester', 'regime', 'active'];

    protected function casts(): array
    {
        return ['semester' => 'integer', 'active' => 'boolean'];
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }

    public function groups(): HasMany
    {
        return $this->hasMany(StudentGroup::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(TimetableVersion::class);
    }

    public function publishedVersion(): HasOne
    {
        return $this->hasOne(TimetableVersion::class)
            ->where('status', TimetableVersion::STATUS_PUBLISHED);
    }
}
