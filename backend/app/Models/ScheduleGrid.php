<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ScheduleGrid extends Model
{
    protected $fillable = ['regime', 'name'];

    public function slots(): HasMany
    {
        return $this->hasMany(ScheduleGridSlot::class)->orderBy('weekday')->orderBy('starts_at');
    }
}
