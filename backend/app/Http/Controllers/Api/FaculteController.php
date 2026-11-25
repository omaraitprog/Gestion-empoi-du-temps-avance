<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\FaculteRequest;
use App\Http\Resources\FaculteResource;
use App\Models\Faculte;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class FaculteController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Faculte::query()->orderBy('nom');
        return FaculteResource::collection($this->paginate($query, $request));
    }

    public function store(FaculteRequest $request): FaculteResource
    {
        return new FaculteResource(Faculte::query()->create($request->validated()));
    }

    public function show(Faculte $faculte): FaculteResource
    {
        return new FaculteResource($faculte);
    }

    public function update(FaculteRequest $request, Faculte $faculte): FaculteResource
    {
        $faculte->update($request->validated());
        return new FaculteResource($faculte->fresh());
    }

    public function destroy(Faculte $faculte): Response
    {
        $faculte->delete();
        return response()->noContent();
    }
}