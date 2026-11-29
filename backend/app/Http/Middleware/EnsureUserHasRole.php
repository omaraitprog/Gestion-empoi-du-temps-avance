<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $allowed = array_values(array_filter(array_merge(...array_map(
            static fn (string $role): array => explode(',', $role),
            $roles
        ))));
        $user = $request->user();

        if ($user === null || ! $user->active || ! $user->roles()->whereIn('role', $allowed)
            ->when(in_array('coordinator', $allowed, true), fn ($query) => $query->where(function ($query) use ($allowed) {
                if (count($allowed) === 1 && $allowed[0] === 'coordinator') $query->whereNotNull('department_id');
                else $query->orWhere('role', '!=', 'coordinator')->orWhereNotNull('department_id');
            }))->exists()) {
            abort(403, 'Aucun droit pour cette action.');
        }

        return $next($request);
    }
}
