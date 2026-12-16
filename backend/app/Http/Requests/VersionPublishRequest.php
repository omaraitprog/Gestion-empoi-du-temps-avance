<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VersionPublishRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    public function rules(): array
    {
        return [
            'effective_from' => ['required', 'date_format:Y-m-d'],
            'reason' => ['required', 'string', 'max:1000'],
            /** Si true : retire les séances en conflit puis publie le reste. */
            'drop_conflicts' => ['sometimes', 'boolean'],
        ];
    }
}
