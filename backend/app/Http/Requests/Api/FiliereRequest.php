<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class FiliereRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'departement_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:departements,id'],
            'nom' => [$this->isMethod('post') ? 'required' : 'sometimes', 'string', 'max:255'],
        ];
    }
}