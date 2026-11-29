<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VersionCreateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'annual_track_id' => ['required', 'string', 'exists:annual_tracks,public_id'],
            'copy_published' => ['sometimes', 'boolean'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
