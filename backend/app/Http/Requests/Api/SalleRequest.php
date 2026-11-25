<?php

namespace App\Http\Requests\Api;

use App\Enums\SalleType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SalleRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'nom' => [$this->isMethod('post') ? 'required' : 'sometimes', 'string', 'max:255'],
            'type' => [$this->isMethod('post') ? 'required' : 'sometimes', Rule::in(SalleType::values())],
            'capacite' => [$this->isMethod('post') ? 'required' : 'sometimes', 'integer', 'min:1'],
        ];
    }
}