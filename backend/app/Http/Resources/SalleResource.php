<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Salle */
class SalleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nom' => $this->nom,
            'type' => $this->type?->value ?? $this->type,
            'capacite' => $this->capacite,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}