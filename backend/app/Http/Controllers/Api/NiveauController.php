<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\NiveauRequest;
use App\Http\Resources\NiveauResource;
use App\Models\Niveau;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class NiveauController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Niveau::query()->with('filiere.departement')->orderBy('nom');
        if ($request->filled('filiere_id')) {
            $query->where('filiere_id', $request->integer('filiere_id'));
        }
        return NiveauResource::collection($this->paginate($query, $request));
    }

    public function store(NiveauRequest $request): NiveauResource
    {
        $item = Niveau::query()->create($request->validated());
        return new NiveauResource($item->load('filiere.departement'));
    }

    public function show(Niveau $niveau): NiveauResource
    {
        return new NiveauResource($niveau->load('filiere.departement'));
    }

    public function update(NiveauRequest $request, Niveau $niveau): NiveauResource
    {
        $niveau->update($request->validated());
        return new NiveauResource($niveau->fresh()->load('filiere.departement'));
    }

    public function destroy(Niveau $niveau): Response
    {
        $niveau->delete();
        return response()->noContent();
    }
}