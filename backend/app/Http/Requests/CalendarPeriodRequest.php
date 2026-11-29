<?php

namespace App\Http\Requests;

use App\Models\CalendarPeriod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class CalendarPeriodRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        $required = $this->route('calendarPeriod') === null ? 'required' : 'sometimes';

        return [
            'type' => [$required, Rule::in([CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE, CalendarPeriod::TYPE_DEFENSE])],
            'label' => [$required, 'string', 'max:255'],
            'start_date' => [$required, 'date_format:Y-m-d'],
            'end_date' => [$required, 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if (in_array($this->input('type'), [CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE], true)
                && $this->filled('department_id')) {
                $validator->errors()->add('department_id', 'Les périodes DS et rattrapage sont communes à toute l’école.');
            }
        }];
    }
}
