<?php

namespace App\Http\Requests\Api;

use App\Enums\SeanceType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EnseignantModuleRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'enseignant_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:enseignants,id'],
            'module_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:modules,id'],
            'type' => [$this->isMethod('post') ? 'required' : 'sometimes', Rule::in(SeanceType::values())],
            'groupe_id' => ['nullable', 'exists:groupes,id'],
        ];
    }
}