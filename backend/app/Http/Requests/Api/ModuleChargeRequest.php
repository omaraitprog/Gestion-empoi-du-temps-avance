<?php

namespace App\Http\Requests\Api;

use App\Enums\SeanceType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ModuleChargeRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'module_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:modules,id'],
            'type' => [$this->isMethod('post') ? 'required' : 'sometimes', Rule::in(SeanceType::values())],
            'volume_total_h' => ['sometimes', 'numeric', 'min:0'],
            'heures_par_semaine' => ['sometimes', 'numeric', 'min:0'],
            'creneaux_par_semaine' => ['sometimes', 'integer', 'min:0', 'max:20'],
            'necessite_groupes' => ['sometimes', 'boolean'],
        ];
    }
}