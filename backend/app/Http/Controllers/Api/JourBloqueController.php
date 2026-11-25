<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JourBloqueRequest;
use App\Http\Resources\JourBloqueResource;
use App\Models\JourBloque;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class JourBloqueController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = JourBloque::query()->orderBy('date');
        return JourBloqueResource::collection($this->paginate($query, $request));
    }

    public function store(JourBloqueRequest $request): JourBloqueResource
    {
        return new JourBloqueResource(JourBloque::query()->create($request->validated()));
    }

    public function show(JourBloque $jours_bloque): JourBloqueResource
    {
        return new JourBloqueResource($jours_bloque);
    }

    public function update(JourBloqueRequest $request, JourBloque $jours_bloque): JourBloqueResource
    {
        $jours_bloque->update($request->validated());
        return new JourBloqueResource($jours_bloque->fresh());
    }

    public function destroy(JourBloque $jours_bloque): Response
    {
        $jours_bloque->delete();
        return response()->noContent();
    }
}