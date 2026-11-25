<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ModuleRequest;
use App\Http\Resources\ModuleResource;
use App\Models\Module;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ModuleController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Module::query()->with(['semestre.niveau', 'charges'])->orderBy('code');
        if ($request->filled('semestre_id')) {
            $query->where('semestre_id', $request->integer('semestre_id'));
        }
        return ModuleResource::collection($this->paginate($query, $request));
    }

    public function store(ModuleRequest $request): ModuleResource
    {
        $item = Module::query()->create($request->validated());
        return new ModuleResource($item->load(['semestre.niveau', 'charges']));
    }

    public function show(Module $module): ModuleResource
    {
        return new ModuleResource($module->load(['semestre.niveau', 'charges']));
    }

    public function update(ModuleRequest $request, Module $module): ModuleResource
    {
        $module->update($request->validated());
        return new ModuleResource($module->fresh()->load(['semestre.niveau', 'charges']));
    }

    public function destroy(Module $module): Response
    {
        $module->delete();
        return response()->noContent();
    }
}