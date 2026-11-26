<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StaffAccountController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => User::query()
            ->whereHas('roles', fn ($query) => $query->whereIn('role', [UserRole::TEACHER, UserRole::COORDINATOR]))
            ->with('roles.department:id,name')->orderBy('name')->get()
            ->map(fn (User $user) => $user->toAuthArray())]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($request->has('email')) {
            $request->merge(['email' => Str::lower((string) $request->input('email'))]);
        }
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email', 'ends_with:@uiz.ac.ma'],
            'password' => ['required', 'string', 'min:12'],
            'role' => ['required', Rule::in([UserRole::TEACHER, UserRole::COORDINATOR])],
            'department_id' => ['nullable', 'required_if:role,coordinator', 'exists:departments,id'],
        ]);

        $user = DB::transaction(function () use ($data) {
            $user = User::create(['name' => $data['name'], 'email' => $data['email'], 'password' => $data['password']]);
            $user->assignRole($data['role'], isset($data['department_id']) ? (int) $data['department_id'] : null);

            return $user;
        });

        return response()->json(['data' => $user->load('roles.department')->toAuthArray()], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        abort_unless($user->roles()->whereIn('role', [UserRole::TEACHER, UserRole::COORDINATOR])->exists(), 404);
        if ($request->has('email')) {
            $request->merge(['email' => Str::lower((string) $request->input('email'))]);
        }
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', 'ends_with:@uiz.ac.ma', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => ['sometimes', 'string', 'min:12'],
            'role' => ['sometimes', 'required', Rule::in([UserRole::TEACHER, UserRole::COORDINATOR])],
            'department_id' => ['sometimes', 'nullable', 'required_if:role,coordinator', 'exists:departments,id'],
            'active' => ['sometimes', 'boolean'],
        ]);

        $currentAssignment = $user->roles()->whereIn('role', [UserRole::TEACHER, UserRole::COORDINATOR])->first();
        $nextRole = $data['role'] ?? $currentAssignment->role;
        $nextDepartmentId = array_key_exists('department_id', $data) ? $data['department_id'] : $currentAssignment->department_id;
        if ($nextRole === UserRole::COORDINATOR && $nextDepartmentId === null) {
            throw \Illuminate\Validation\ValidationException::withMessages(['department_id' => 'Un coordinateur doit être rattaché à un département.']);
        }

        DB::transaction(function () use ($user, $data) {
            $user->update(collect($data)->only(['name', 'email', 'password', 'active'])->all());
            if (isset($data['role']) || array_key_exists('department_id', $data)) {
                $assignment = $user->roles()->whereIn('role', [UserRole::TEACHER, UserRole::COORDINATOR])->first();
                $role = $data['role'] ?? $assignment->role;
                $departmentId = array_key_exists('department_id', $data) ? $data['department_id'] : $assignment->department_id;
                $user->roles()->whereIn('role', [UserRole::TEACHER, UserRole::COORDINATOR])->delete();
                $user->assignRole($role, $departmentId === null ? null : (int) $departmentId);
            }
            if (($data['active'] ?? true) === false || ! empty($data['password']) || isset($data['email'])) {
                $user->tokens()->delete();
                if (Schema::hasTable('sessions')) {
                    DB::table('sessions')->where('user_id', $user->id)->delete();
                }
            }
        });

        return response()->json(['data' => $user->fresh()->load('roles.department')->toAuthArray()]);
    }
}
