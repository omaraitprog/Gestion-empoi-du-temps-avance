<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TimetableVersion extends Model
{
    use HasPublicUlid;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_SUBMITTED = 'submitted';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_ARCHIVED = 'archived';

    protected $fillable = [
        'public_id',
        'annual_track_id',
        'number',
        'status',
        'effective_from',
        'reason',
        'created_by',
        'pdf_path',
    ];

    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'effective_from' => 'date',
        ];
    }

    public function annualTrack(): BelongsTo
    {
        return $this->belongsTo(AnnualTrack::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(TimetableSession::class);
    }

    public function transitions(): HasMany
    {
        return $this->hasMany(TimetableVersionTransition::class, 'timetable_version_id')->orderBy('created_at')->orderBy('id');
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }
}
