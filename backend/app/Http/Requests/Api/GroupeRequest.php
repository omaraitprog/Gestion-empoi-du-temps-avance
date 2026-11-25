<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class GroupeRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'niveau_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:niveaux,id'],
            'nom' => [$this->isMethod('post') ? 'required' : 'sometimes', 'string', 'max:255'],
            'effectif' => ['sometimes', 'integer', 'min:0'],
        ];
    }
}