<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreAnneeUniversitaireRequest;
use App\Http\Requests\Api\UpdateAnneeUniversitaireRequest;
use App\Http\Resources\AnneeUniversitaireResource;
use App\Models\AnneeUniversitaire;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class AnneeUniversitaireController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = AnneeUniversitaire::query()->orderByDesc('date_debut');

        return AnneeUniversitaireResource::collection($this->paginate($query, $request));
    }

    public function store(StoreAnneeUniversitaireRequest $request): AnneeUniversitaireResource
    {
        $data = $request->validated();

        if (! empty($data['active'])) {
            AnneeUniversitaire::query()->update(['active' => false]);
        }

        $annee = AnneeUniversitaire::query()->create($data);

        return new AnneeUniversitaireResource($annee);
    }

    public function show(AnneeUniversitaire $annees_universitaire): AnneeUniversitaireResource
    {
        return new AnneeUniversitaireResource($annees_universitaire);
    }

    public function update(UpdateAnneeUniversitaireRequest $request, AnneeUniversitaire $annees_universitaire): AnneeUniversitaireResource
    {
        $data = $request->validated();

        if (! empty($data['active'])) {
            AnneeUniversitaire::query()->whereKeyNot($annees_universitaire->id)->update(['active' => false]);
        }

        $annees_universitaire->update($data);

        return new AnneeUniversitaireResource($annees_universitaire->fresh());
    }

    public function destroy(AnneeUniversitaire $annees_universitaire): Response
    {
        $annees_universitaire->delete();

        return response()->noContent();
    }
}
