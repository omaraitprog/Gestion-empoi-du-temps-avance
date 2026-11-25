<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ModuleChargeRequest;
use App\Http\Resources\ModuleChargeResource;
use App\Models\ModuleCharge;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ModuleChargeController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = ModuleCharge::query()->with('module')->orderBy('type');
        if ($request->filled('module_id')) {
            $query->where('module_id', $request->integer('module_id'));
        }
        return ModuleChargeResource::collection($this->paginate($query, $request));
    }

    public function store(ModuleChargeRequest $request): ModuleChargeResource
    {
        $item = ModuleCharge::query()->create($request->validated());
        return new ModuleChargeResource($item->load('module'));
    }

    public function show(ModuleCharge $module_charge): ModuleChargeResource
    {
        return new ModuleChargeResource($module_charge->load('module'));
    }

    public function update(ModuleChargeRequest $request, ModuleCharge $module_charge): ModuleChargeResource
    {
        $module_charge->update($request->validated());
        return new ModuleChargeResource($module_charge->fresh()->load('module'));
    }

    public function destroy(ModuleCharge $module_charge): Response
    {
        $module_charge->delete();
        return response()->noContent();
    }
}