<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\DepartementRequest;
use App\Http\Resources\DepartementResource;
use App\Models\Departement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class DepartementController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Departement::query()->with('faculte')->orderBy('nom');
        if ($request->filled('faculte_id')) {
            $query->where('faculte_id', $request->integer('faculte_id'));
        }
        return DepartementResource::collection($this->paginate($query, $request));
    }

    public function store(DepartementRequest $request): DepartementResource
    {
        $item = Departement::query()->create($request->validated());
        return new DepartementResource($item->load('faculte'));
    }

    public function show(Departement $departement): DepartementResource
    {
        return new DepartementResource($departement->load('faculte'));
    }

    public function update(DepartementRequest $request, Departement $departement): DepartementResource
    {
        $departement->update($request->validated());
        return new DepartementResource($departement->fresh()->load('faculte'));
    }

    public function destroy(Departement $departement): Response
    {
        $departement->delete();
        return response()->noContent();
    }
}