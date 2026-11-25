<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Niveau */
class NiveauResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'filiere_id' => $this->filiere_id,
            'nom' => $this->nom,
            'filiere' => new FiliereResource($this->whenLoaded('filiere')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}