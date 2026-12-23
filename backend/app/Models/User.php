<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Models\Concerns\HasPublicUlid;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use InvalidArgumentException;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasPublicUlid, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'public_id',
        'name',
        'email',
        'password',
        'active',
        'annual_track_id',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'active' => 'boolean',
        ];
    }

    public function roles(): HasMany
    {
        return $this->hasMany(UserRole::class);
    }

    public function annualTrack(): BelongsTo
    {
        return $this->belongsTo(AnnualTrack::class);
    }

    public function teacherUnavailabilities(): HasMany
    {
        return $this->hasMany(TeacherUnavailability::class);
    }

    public function taughtModules(): BelongsToMany
    {
        return $this->belongsToMany(Module::class, 'module_teacher');
    }

    public function assignRole(string $role, ?int $departmentId = null): UserRole
    {
        if (! in_array($role, UserRole::ROLES, true)) {
            throw new InvalidArgumentException('Rôle inconnu.');
        }
        if ($role === UserRole::COORDINATOR && $departmentId === null) {
            throw new InvalidArgumentException('Un coordinateur doit être rattaché à un département.');
        }
        if (in_array($role, [UserRole::ADMIN, UserRole::STUDENT], true) && $departmentId !== null) {
            throw new InvalidArgumentException('Ce rôle ne peut pas être limité à un département.');
        }

        return $this->roles()->firstOrCreate([
            'role' => $role,
            'department_id' => $departmentId,
        ]);
    }

    public function hasRole(string $role, ?int $departmentId = null): bool
    {
        return $this->roles()->where('role', $role)
            ->when($departmentId !== null, fn ($query) => $query->where('department_id', $departmentId))
            ->when($role === UserRole::COORDINATOR && $departmentId === null, fn ($query) => $query->whereNotNull('department_id'))
            ->exists();
    }

    public function isAdmin(): bool
    {
        return $this->hasRole(UserRole::ADMIN);
    }

    /**
     * Identité renvoyée au frontend. Aucun rôle n'est inventé.
     *
     * @return array<string, mixed>
     */
    public function toAuthArray(): array
    {
        $this->loadMissing(['roles.department', 'annualTrack.program']);

        $track = $this->annualTrack;

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'name' => $this->name,
            'email' => $this->email,
            'active' => $this->active,
            'roles' => $this->roles->map(fn (UserRole $assignment) => [
                'role' => $assignment->role,
                'department_id' => $assignment->department_id,
                'department_name' => $assignment->department?->name,
            ])->values(),
            'student_offering' => $track ? [
                'id' => $track->public_id,
                'code' => $track->program?->code,
                'name' => $track->program?->name,
                'semester' => $track->semester,
                'regime' => $track->regime,
            ] : null,
        ];
    }
}
