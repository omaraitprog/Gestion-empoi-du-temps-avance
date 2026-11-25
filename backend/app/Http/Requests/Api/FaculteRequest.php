<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;

class FaculteRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'nom' => [$this->isMethod('post') ? 'required' : 'sometimes', 'string', 'max:255'],
        ];
    }
}