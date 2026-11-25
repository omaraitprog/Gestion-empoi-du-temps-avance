<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SemestreRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'niveau_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:niveaux,id'],
            'annee_universitaire_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:annees_universitaires,id'],
            'numero' => [$this->isMethod('post') ? 'required' : 'sometimes', 'integer', Rule::in([1, 2])],
            'date_debut' => [$this->isMethod('post') ? 'required' : 'sometimes', 'date'],
            'date_fin' => [$this->isMethod('post') ? 'required' : 'sometimes', 'date', 'after_or_equal:date_debut'],
        ];
    }
}