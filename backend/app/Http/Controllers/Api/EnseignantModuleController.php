<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\EnseignantModuleRequest;
use App\Http\Resources\EnseignantModuleResource;
use App\Models\EnseignantModule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class EnseignantModuleController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = EnseignantModule::query()
            ->with(['enseignant.user', 'module', 'groupe'])
            ->orderBy('id');

        if ($request->filled('enseignant_id')) {
            $query->where('enseignant_id', $request->integer('enseignant_id'));
        }
        if ($request->filled('module_id')) {
            $query->where('module_id', $request->integer('module_id'));
        }

        return EnseignantModuleResource::collection($this->paginate($query, $request));
    }

    public function store(EnseignantModuleRequest $request): EnseignantModuleResource
    {
        $item = EnseignantModule::query()->create($request->validated());
        return new EnseignantModuleResource($item->load(['enseignant.user', 'module', 'groupe']));
    }

    public function show(EnseignantModule $enseignant_module): EnseignantModuleResource
    {
        return new EnseignantModuleResource($enseignant_module->load(['enseignant.user', 'module', 'groupe']));
    }

    public function update(EnseignantModuleRequest $request, EnseignantModule $enseignant_module): EnseignantModuleResource
    {
        $enseignant_module->update($request->validated());
        return new EnseignantModuleResource($enseignant_module->fresh()->load(['enseignant.user', 'module', 'groupe']));
    }

    public function destroy(EnseignantModule $enseignant_module): Response
    {
        $enseignant_module->delete();
        return response()->noContent();
    }
}