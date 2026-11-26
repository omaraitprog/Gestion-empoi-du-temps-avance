<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\StudentGroup;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StudentGroupController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => StudentGroup::with(['annualTrack.program:id,code,name', 'parent:id,name'])->orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'annual_track_id' => ['required', 'exists:annual_tracks,id'],
            'parent_id' => ['nullable', 'exists:student_groups,id'],
            'name' => ['required', 'string', 'max:80'],
            'kind' => ['required', Rule::in(['promotion', 'section', 'td', 'tp'])],
            'size' => ['nullable', 'integer', 'min:0'],
        ]);
        $this->validateParent($data);
        $group = StudentGroup::create($data);

        return response()->json(['data' => $group->load(['annualTrack.program:id,code,name', 'parent:id,name'])], 201);
    }

    public function update(Request $request, StudentGroup $group): JsonResponse
    {
        $data = $request->validate([
            'annual_track_id' => ['sometimes', 'required', 'exists:annual_tracks,id'],
            'parent_id' => ['sometimes', 'nullable', 'exists:student_groups,id'],
            'name' => ['sometimes', 'required', 'string', 'max:80'],
            'kind' => ['sometimes', 'required', Rule::in(['promotion', 'section', 'td', 'tp'])],
            'size' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'active' => ['sometimes', 'boolean'],
        ]);
        $this->validateParent(array_merge($group->only(['annual_track_id', 'parent_id', 'kind']), $data), $group);
        $group->update($data);

        return response()->json(['data' => $group->fresh()->load(['annualTrack.program:id,code,name', 'parent:id,name'])]);
    }

    private function validateParent(array $data, ?StudentGroup $group = null): void
    {
        if (($data['kind'] ?? null) === 'promotion' && ! empty($data['parent_id'])) {
            throw ValidationException::withMessages(['parent_id' => 'Une promotion ne peut pas avoir de parent.']);
        }
        if (empty($data['parent_id'])) {
            if (in_array($data['kind'] ?? null, ['section', 'td', 'tp'], true)) {
                throw ValidationException::withMessages(['parent_id' => 'Ce type de groupe doit être rattaché à son parent.']);
            }
            return;
        }

        $parent = StudentGroup::findOrFail($data['parent_id']);
        if ((int) $parent->annual_track_id !== (int) $data['annual_track_id']) {
            throw ValidationException::withMessages(['parent_id' => 'Le parent doit appartenir au même parcours annuel.']);
        }
        if ($group && (int) $group->id === (int) $parent->id) {
            throw ValidationException::withMessages(['parent_id' => 'Un groupe ne peut pas être son propre parent.']);
        }
        $allowedParentKinds = match ($data['kind'] ?? null) {
            'section' => ['promotion'],
            'td', 'tp' => ['section'],
            default => [],
        };
        if (! in_array($parent->kind, $allowedParentKinds, true)) {
            throw ValidationException::withMessages(['parent_id' => 'La hiérarchie doit suivre promotion, section, puis TD ou TP.']);
        }

        $ancestorId = $parent->parent_id;
        while ($group && $ancestorId !== null) {
            if ((int) $ancestorId === (int) $group->id) {
                throw ValidationException::withMessages(['parent_id' => 'Cette modification créerait un cycle dans les groupes.']);
            }
            $ancestorId = StudentGroup::query()->whereKey($ancestorId)->value('parent_id');
        }
    }
}
