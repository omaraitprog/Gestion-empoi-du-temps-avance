<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Module */
class ModuleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'semestre_id' => $this->semestre_id,
            'code' => $this->code,
            'intitule' => $this->intitule,
            'semestre' => new SemestreResource($this->whenLoaded('semestre')),
            'charges' => ModuleChargeResource::collection($this->whenLoaded('charges')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}