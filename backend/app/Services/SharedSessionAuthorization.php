<?php

namespace App\Services;

use App\Models\StudentGroup;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Support\Collection;

class SharedSessionAuthorization
{
    /**
     * A coordinator may write only within one department, and only in their department.
     * The owner track's department must be represented by at least one linked group.
     *
     * @param  Collection<int, StudentGroup>  $groups
     */
    public function authorize(User $actor, TimetableVersion $ownerVersion, Collection $groups): void
    {
        $ownerDepartmentId = (int) $ownerVersion->annualTrack->program->department_id;
        $groupDepartmentIds = $groups
            ->map(fn (StudentGroup $group) => (int) $group->annualTrack->program->department_id)
            ->unique()
            ->values();

        abort_unless($groupDepartmentIds->contains($ownerDepartmentId), 422, 'Au moins un groupe doit appartenir au parcours propriétaire.');

        if ($actor->isAdmin()) {
            return;
        }

        abort_unless($groupDepartmentIds->count() === 1, 403, 'Une séance entre plusieurs départements doit être gérée par un administrateur.');
        abort_unless(
            $actor->hasRole(UserRole::COORDINATOR, $ownerDepartmentId),
            403,
            'Le coordinateur ne peut gérer que les séances de son département.'
        );
    }
}
