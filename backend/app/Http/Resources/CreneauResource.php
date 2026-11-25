<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Creneau */
class CreneauResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'numero' => $this->numero,
            'heure_debut' => substr((string) $this->heure_debut, 0, 5),
            'heure_fin' => substr((string) $this->heure_fin, 0, 5),
            'ouvert_samedi' => $this->ouvert_samedi,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}