<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class TimetableSession extends Model
{
    use HasPublicUlid;

    public const CATEGORY_REGULAR = 'regular';

    public const CATEGORY_DS = 'ds';

    public const CATEGORY_RETAKE = 'retake';

    public const KIND_RECURRING = 'recurring';

    public const KIND_ONE_OFF = 'one_off';

    public const MODE_ONSITE = 'onsite';

    public const MODE_ONLINE = 'online';

    protected $fillable = [
        'public_id',
        'timetable_version_id',
        'module_id',
        'type',
        'category',
        'kind',
        'day_of_week',
        'event_date',
        'start_time',
        'end_time',
        'valid_from',
        'valid_to',
        'mode',
        'room_id',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'day_of_week' => 'integer',
            'event_date' => 'date',
            'valid_from' => 'date',
            'valid_to' => 'date',
        ];
    }

    public function version(): BelongsTo
    {
        return $this->belongsTo(TimetableVersion::class, 'timetable_version_id');
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function groups(): BelongsToMany
    {
        return $this->belongsToMany(StudentGroup::class, 'timetable_session_group');
    }

    public function teachers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'timetable_session_teacher');
    }
}
