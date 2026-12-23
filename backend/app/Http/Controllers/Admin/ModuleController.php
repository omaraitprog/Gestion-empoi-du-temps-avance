<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ModuleController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Module::with(['annualTracks:id', 'teachers:id,public_id,name'])->orderBy('title')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['nullable', 'string', 'max:32', 'unique:modules,code'],
            'title' => ['required', 'string', 'max:255'],
            'annual_track_ids' => ['sometimes', 'array'],
            'annual_track_ids.*' => ['integer', 'distinct', 'exists:annual_tracks,id'],
            'teacher_ids' => ['sometimes', 'array'],
            'teacher_ids.*' => ['integer', 'distinct', 'exists:users,id'],
        ]);
        $trackIds = $data['annual_track_ids'] ?? [];
        $teacherIds = $this->validatedTeacherIds($data['teacher_ids'] ?? []);
        unset($data['annual_track_ids'], $data['teacher_ids']);
        $module = DB::transaction(function () use ($data, $trackIds, $teacherIds) {
            $module = Module::create($data);
            $module->annualTracks()->sync($trackIds);
            $module->teachers()->sync($teacherIds);
            return $module;
        });

        return response()->json(['data' => $module->load(['annualTracks:id', 'teachers:id,public_id,name'])], 201);
    }

    public function update(Request $request, Module $module): JsonResponse
    {
        $data = $request->validate([
            'code' => ['sometimes', 'nullable', 'string', 'max:32', Rule::unique('modules', 'code')->ignore($module->id)],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'active' => ['sometimes', 'boolean'],
            'annual_track_ids' => ['sometimes', 'array'],
            'annual_track_ids.*' => ['integer', 'distinct', 'exists:annual_tracks,id'],
            'teacher_ids' => ['sometimes', 'array'],
            'teacher_ids.*' => ['integer', 'distinct', 'exists:users,id'],
        ]);
        DB::transaction(function () use ($module, $data) {
            if (array_key_exists('annual_track_ids', $data)) $module->annualTracks()->sync($data['annual_track_ids']);
            if (array_key_exists('teacher_ids', $data)) $module->teachers()->sync($this->validatedTeacherIds($data['teacher_ids']));
            unset($data['annual_track_ids'], $data['teacher_ids']);
            $module->update($data);
        });

        return response()->json(['data' => $module->fresh()->load(['annualTracks:id', 'teachers:id,public_id,name'])]);
    }

    /** @param  list<int>  $teacherIds */
    private function validatedTeacherIds(array $teacherIds): array
    {
        if ($teacherIds === []) {
            return [];
        }

        $teachers = User::query()->whereIn('id', $teacherIds)->where('active', true)->get();
        if ($teachers->count() !== count($teacherIds) || $teachers->contains(fn (User $teacher) => ! $teacher->hasRole(UserRole::TEACHER))) {
            throw ValidationException::withMessages([
                'teacher_ids' => 'Chaque enseignant affecté doit avoir un compte enseignant actif.',
            ]);
        }

        return $teacherIds;
    }
}
