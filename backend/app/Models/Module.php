<?php

namespace App\Models;

use App\Models\Concerns\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\DB;

class Module extends Model
{
    use HasPublicUlid;

    protected $fillable = ['public_id', 'code', 'title', 'active'];

    protected function casts(): array { return ['active' => 'boolean']; }

    public function annualTracks(): BelongsToMany { return $this->belongsToMany(AnnualTrack::class); }

    public function teachers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'module_teacher');
    }

    public static function syncTeachersFromSessions(): void
    {
        $pairs = DB::table('timetable_session_teacher')
            ->join('timetable_sessions', 'timetable_sessions.id', '=', 'timetable_session_teacher.timetable_session_id')
            ->select('timetable_sessions.module_id', 'timetable_session_teacher.user_id')
            ->distinct()
            ->get()
            ->groupBy('module_id');

        foreach ($pairs as $moduleId => $rows) {
            $module = self::query()->find($moduleId);
            $module?->teachers()->syncWithoutDetaching($rows->pluck('user_id')->all());
        }
    }
}
