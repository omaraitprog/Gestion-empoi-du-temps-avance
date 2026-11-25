<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\SemestreRequest;
use App\Http\Resources\SemestreResource;
use App\Models\Semestre;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class SemestreController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Semestre::query()->with(['niveau.filiere', 'anneeUniversitaire'])->orderBy('numero');
        if ($request->filled('niveau_id')) {
            $query->where('niveau_id', $request->integer('niveau_id'));
        }
        if ($request->filled('annee_universitaire_id')) {
            $query->where('annee_universitaire_id', $request->integer('annee_universitaire_id'));
        }
        return SemestreResource::collection($this->paginate($query, $request));
    }

    public function store(SemestreRequest $request): SemestreResource
    {
        $item = Semestre::query()->create($request->validated());
        return new SemestreResource($item->load(['niveau.filiere', 'anneeUniversitaire']));
    }

    public function show(Semestre $semestre): SemestreResource
    {
        return new SemestreResource($semestre->load(['niveau.filiere', 'anneeUniversitaire']));
    }

    public function update(SemestreRequest $request, Semestre $semestre): SemestreResource
    {
        $semestre->update($request->validated());
        return new SemestreResource($semestre->fresh()->load(['niveau.filiere', 'anneeUniversitaire']));
    }

    public function destroy(Semestre $semestre): Response
    {
        $semestre->delete();
        return response()->noContent();
    }
}