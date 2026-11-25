<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Enseignant */
class EnseignantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'departement_id' => $this->departement_id,
            'max_creneaux_jour' => $this->max_creneaux_jour,
            'user' => [
                'id' => $this->user?->id,
                'name' => $this->user?->name,
                'email' => $this->user?->email,
                'role' => $this->user?->role?->value ?? $this->user?->role,
            ],
            'departement' => new DepartementResource($this->whenLoaded('departement')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}