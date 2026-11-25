<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreneauRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'numero' => [
                $this->isMethod('post') ? 'required' : 'sometimes',
                'integer',
                'min:1',
                'max:4',
                Rule::unique('creneaux', 'numero')->ignore($this->route('creneau')?->id),
            ],
            'heure_debut' => [$this->isMethod('post') ? 'required' : 'sometimes', 'date_format:H:i'],
            'heure_fin' => [$this->isMethod('post') ? 'required' : 'sometimes', 'date_format:H:i', 'after:heure_debut'],
            'ouvert_samedi' => ['sometimes', 'boolean'],
        ];
    }
}