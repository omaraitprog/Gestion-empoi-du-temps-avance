<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Groupe */
class GroupeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'niveau_id' => $this->niveau_id,
            'nom' => $this->nom,
            'effectif' => $this->effectif,
            'niveau' => new NiveauResource($this->whenLoaded('niveau')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}