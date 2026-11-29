<?php

namespace App\Http\Requests;

use App\Models\TeacherUnavailability;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class TeacherUnavailabilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'kind' => ['required', Rule::in(TeacherUnavailability::KINDS)],
            'weekday' => ['exclude_unless:kind,weekly', 'required', 'integer', 'between:1,7'],
            'date' => ['exclude_unless:kind,dated', 'required', 'date_format:Y-m-d'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i'],
            'note' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            $start = $this->input('start_time');
            $end = $this->input('end_time');

            if (is_string($start) && is_string($end) && $end <= $start) {
                $validator->errors()->add('end_time', 'L’heure de fin doit être postérieure à l’heure de début.');
            }
        }];
    }
}
