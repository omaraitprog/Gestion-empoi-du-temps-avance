<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class JourBloqueRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'date' => [
                $this->isMethod('post') ? 'required' : 'sometimes',
                'date',
                Rule::unique('jours_bloques', 'date')->ignore($this->route('jours_bloque')?->id),
            ],
            'motif' => [$this->isMethod('post') ? 'required' : 'sometimes', 'string', 'max:255'],
        ];
    }
}