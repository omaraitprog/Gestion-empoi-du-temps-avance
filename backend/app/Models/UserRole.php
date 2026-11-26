<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserRole extends Model
{
    public const ADMIN = 'admin';

    public const COORDINATOR = 'coordinator';

    public const TEACHER = 'teacher';

    public const STUDENT = 'student';

    public const ROLES = [
        self::ADMIN,
        self::COORDINATOR,
        self::TEACHER,
        self::STUDENT,
    ];

    protected $fillable = [
        'user_id',
        'role',
        'department_id',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }
}
