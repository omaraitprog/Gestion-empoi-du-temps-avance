<?php

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ModuleRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        $semestreId = $this->input('semestre_id') ?? $this->route('module')?->semestre_id;

        return [
            'semestre_id' => [$this->isMethod('post') ? 'required' : 'sometimes', 'exists:semestres,id'],
            'code' => [
                $this->isMethod('post') ? 'required' : 'sometimes',
                'string',
                'max:50',
                Rule::unique('modules', 'code')
                    ->where(fn ($q) => $q->where('semestre_id', $semestreId))
                    ->ignore($this->route('module')?->id),
            ],
            'intitule' => [$this->isMethod('post') ? 'required' : 'sometimes', 'string', 'max:255'],
        ];
    }
}