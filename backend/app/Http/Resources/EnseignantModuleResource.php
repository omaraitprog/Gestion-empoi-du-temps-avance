<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\EnseignantModule */
class EnseignantModuleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'enseignant_id' => $this->enseignant_id,
            'module_id' => $this->module_id,
            'type' => $this->type?->value ?? $this->type,
            'groupe_id' => $this->groupe_id,
            'enseignant' => new EnseignantResource($this->whenLoaded('enseignant')),
            'module' => new ModuleResource($this->whenLoaded('module')),
            'groupe' => new GroupeResource($this->whenLoaded('groupe')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}