<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\SalleRequest;
use App\Http\Resources\SalleResource;
use App\Models\Salle;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class SalleController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Salle::query()->orderBy('nom');
        if ($request->filled('type')) {
            $query->where('type', $request->string('type'));
        }
        return SalleResource::collection($this->paginate($query, $request));
    }

    public function store(SalleRequest $request): SalleResource
    {
        return new SalleResource(Salle::query()->create($request->validated()));
    }

    public function show(Salle $salle): SalleResource
    {
        return new SalleResource($salle);
    }

    public function update(SalleRequest $request, Salle $salle): SalleResource
    {
        $salle->update($request->validated());
        return new SalleResource($salle->fresh());
    }

    public function destroy(Salle $salle): Response
    {
        $salle->delete();
        return response()->noContent();
    }
}