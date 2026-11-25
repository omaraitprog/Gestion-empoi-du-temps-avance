<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            abort(401);
        }

        $role = $user->role?->value ?? (string) $user->role;

        if (! in_array($role, $roles, true)) {
            abort(403, 'Accès refusé pour ce rôle.');
        }

        return $next($request);
    }
}
