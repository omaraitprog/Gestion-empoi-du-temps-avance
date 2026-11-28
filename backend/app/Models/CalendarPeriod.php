<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CalendarPeriod extends Model
{
    use HasPublicUlid;

    public const TYPE_COURSE = 'course';

    public const TYPE_DS = 'ds';

    public const TYPE_RETAKE = 'retake';

    public const TYPE_DEFENSE = 'defense';

    protected $fillable = [
        'public_id',
        'type',
        'label',
        'start_date',
        'end_date',
        'department_id',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
        ];
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function suspendsCourses(): bool
    {
        return in_array($this->type, [self::TYPE_DS, self::TYPE_RETAKE], true);
    }
}
