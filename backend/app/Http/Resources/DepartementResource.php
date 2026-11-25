<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Departement */
class DepartementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'faculte_id' => $this->faculte_id,
            'nom' => $this->nom,
            'faculte' => new FaculteResource($this->whenLoaded('faculte')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}