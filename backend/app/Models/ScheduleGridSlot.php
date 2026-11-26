<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScheduleGridSlot extends Model
{
    protected $fillable = ['schedule_grid_id', 'weekday', 'starts_at', 'ends_at'];

    protected function casts(): array
    {
        return ['weekday' => 'integer', 'starts_at' => 'string', 'ends_at' => 'string'];
    }

    public function grid(): BelongsTo
    {
        return $this->belongsTo(ScheduleGrid::class, 'schedule_grid_id');
    }
}
