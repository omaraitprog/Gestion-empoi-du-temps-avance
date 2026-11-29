<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TeacherUnavailability extends Model
{
    use HasPublicUlid;

    public const KIND_WEEKLY = 'weekly';

    public const KIND_DATED = 'dated';

    public const KINDS = [self::KIND_WEEKLY, self::KIND_DATED];

    protected $fillable = [
        'public_id',
        'user_id',
        'kind',
        'weekday',
        'date',
        'start_time',
        'end_time',
        'note',
    ];

    protected function casts(): array
    {
        return [
            'weekday' => 'integer',
            'date' => 'date',
        ];
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
