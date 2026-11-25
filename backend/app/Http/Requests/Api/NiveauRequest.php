<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class NiveauRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'filiere_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:filieres,id'],
            'nom' => [$this->isMethod('post') ? 'required' : 'sometimes', 'string', 'max:255'],
        ];
    }
}