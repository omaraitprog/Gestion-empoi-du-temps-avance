<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Etudiant */
class EtudiantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'niveau_id' => $this->niveau_id,
            'groupe_id' => $this->groupe_id,
            'user' => [
                'id' => $this->user?->id,
                'name' => $this->user?->name,
                'email' => $this->user?->email,
                'role' => $this->user?->role?->value ?? $this->user?->role,
            ],
            'niveau' => new NiveauResource($this->whenLoaded('niveau')),
            'groupe' => new GroupeResource($this->whenLoaded('groupe')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}