<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Semestre */
class SemestreResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'niveau_id' => $this->niveau_id,
            'annee_universitaire_id' => $this->annee_universitaire_id,
            'numero' => $this->numero,
            'date_debut' => $this->date_debut?->toDateString(),
            'date_fin' => $this->date_fin?->toDateString(),
            'niveau' => new NiveauResource($this->whenLoaded('niveau')),
            'annee_universitaire' => new AnneeUniversitaireResource($this->whenLoaded('anneeUniversitaire')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}