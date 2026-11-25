<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\ModuleCharge */
class ModuleChargeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'module_id' => $this->module_id,
            'type' => $this->type?->value ?? $this->type,
            'volume_total_h' => (float) $this->volume_total_h,
            'heures_par_semaine' => (float) $this->heures_par_semaine,
            'creneaux_par_semaine' => $this->creneaux_par_semaine,
            'necessite_groupes' => $this->necessite_groupes,
            'module' => new ModuleResource($this->whenLoaded('module')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}