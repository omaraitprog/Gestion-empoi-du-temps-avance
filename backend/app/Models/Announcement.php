<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Announcement extends Model
{
    use HasPublicUlid;

    public const STATUS_PROPOSED = 'proposed';

    public const STATUS_VALIDATED = 'validated';

    public const STATUS_REJECTED = 'rejected';

    public const TYPES = ['online', 'cancel', 'postpone', 'retake', 'room_change'];

    protected $fillable = [
        'public_id',
        'author_user_id',
        'annual_track_id',
        'timetable_session_id',
        'type',
        'occurrence_date',
        'start_time',
        'end_time',
        'room_id',
        'body',
        'online_url',
        'status',
        'validated_by',
        'validated_at',
        'rejection_reason',
    ];

    protected function casts(): array
    {
        return [
            'occurrence_date' => 'date',
            'validated_at' => 'datetime',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_user_id');
    }

    public function annualTrack(): BelongsTo
    {
        return $this->belongsTo(AnnualTrack::class);
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(TimetableSession::class, 'timetable_session_id');
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function validator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'validated_by');
    }

    public function isValidated(): bool
    {
        return $this->status === self::STATUS_VALIDATED;
    }
}
