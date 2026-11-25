<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\GroupeRequest;
use App\Http\Resources\GroupeResource;
use App\Models\Groupe;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class GroupeController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Groupe::query()->with('niveau.filiere')->orderBy('nom');
        if ($request->filled('niveau_id')) {
            $query->where('niveau_id', $request->integer('niveau_id'));
        }
        return GroupeResource::collection($this->paginate($query, $request));
    }

    public function store(GroupeRequest $request): GroupeResource
    {
        $item = Groupe::query()->create($request->validated());
        return new GroupeResource($item->load('niveau.filiere'));
    }

    public function show(Groupe $groupe): GroupeResource
    {
        return new GroupeResource($groupe->load('niveau.filiere'));
    }

    public function update(GroupeRequest $request, Groupe $groupe): GroupeResource
    {
        $groupe->update($request->validated());
        return new GroupeResource($groupe->fresh()->load('niveau.filiere'));
    }

    public function destroy(Groupe $groupe): Response
    {
        $groupe->delete();
        return response()->noContent();
    }
}