<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Module;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ModuleController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Module::with('annualTracks:id')->orderBy('title')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['nullable', 'string', 'max:32', 'unique:modules,code'],
            'title' => ['required', 'string', 'max:255'],
            'annual_track_ids' => ['sometimes', 'array'],
            'annual_track_ids.*' => ['integer', 'distinct', 'exists:annual_tracks,id'],
        ]);
        $trackIds = $data['annual_track_ids'] ?? [];
        unset($data['annual_track_ids']);
        $module = DB::transaction(function () use ($data, $trackIds) {
            $module = Module::create($data);
            $module->annualTracks()->sync($trackIds);
            return $module;
        });

        return response()->json(['data' => $module->load('annualTracks:id')], 201);
    }

    public function update(Request $request, Module $module): JsonResponse
    {
        $data = $request->validate([
            'code' => ['sometimes', 'nullable', 'string', 'max:32', Rule::unique('modules', 'code')->ignore($module->id)],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'active' => ['sometimes', 'boolean'],
            'annual_track_ids' => ['sometimes', 'array'],
            'annual_track_ids.*' => ['integer', 'distinct', 'exists:annual_tracks,id'],
        ]);
        DB::transaction(function () use ($module, $data) {
            if (array_key_exists('annual_track_ids', $data)) $module->annualTracks()->sync($data['annual_track_ids']);
            unset($data['annual_track_ids']);
            $module->update($data);
        });

        return response()->json(['data' => $module->fresh()->load('annualTracks:id')]);
    }
}
