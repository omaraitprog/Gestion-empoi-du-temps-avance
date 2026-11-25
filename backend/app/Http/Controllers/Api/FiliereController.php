<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\FiliereRequest;
use App\Http\Resources\FiliereResource;
use App\Models\Filiere;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class FiliereController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Filiere::query()->with('departement.faculte')->orderBy('nom');
        if ($request->filled('departement_id')) {
            $query->where('departement_id', $request->integer('departement_id'));
        }
        if ($request->filled('faculte_id')) {
            $query->whereHas('departement', fn ($q) => $q->where('faculte_id', $request->integer('faculte_id')));
        }
        return FiliereResource::collection($this->paginate($query, $request));
    }

    public function store(FiliereRequest $request): FiliereResource
    {
        $item = Filiere::query()->create($request->validated());
        return new FiliereResource($item->load('departement.faculte'));
    }

    public function show(Filiere $filiere): FiliereResource
    {
        return new FiliereResource($filiere->load('departement.faculte'));
    }

    public function update(FiliereRequest $request, Filiere $filiere): FiliereResource
    {
        $filiere->update($request->validated());
        return new FiliereResource($filiere->fresh()->load('departement.faculte'));
    }

    public function destroy(Filiere $filiere): Response
    {
        $filiere->delete();
        return response()->noContent();
    }
}