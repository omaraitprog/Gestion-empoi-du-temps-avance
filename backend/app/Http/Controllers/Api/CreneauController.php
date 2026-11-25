<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\CreneauRequest;
use App\Http\Resources\CreneauResource;
use App\Models\Creneau;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class CreneauController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Creneau::query()->orderBy('numero');
        return CreneauResource::collection($this->paginate($query, $request, 50));
    }

    public function store(CreneauRequest $request): CreneauResource
    {
        return new CreneauResource(Creneau::query()->create($request->validated()));
    }

    public function show(Creneau $creneau): CreneauResource
    {
        return new CreneauResource($creneau);
    }

    public function update(CreneauRequest $request, Creneau $creneau): CreneauResource
    {
        $creneau->update($request->validated());
        return new CreneauResource($creneau->fresh());
    }

    public function destroy(Creneau $creneau): Response
    {
        $creneau->delete();
        return response()->noContent();
    }
}