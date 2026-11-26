<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnnualTrack extends Model
{
    public const REGIMES = ['initial', 'arranged'];

    protected $fillable = ['program_id', 'academic_year_id', 'semester', 'regime', 'active'];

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
}
