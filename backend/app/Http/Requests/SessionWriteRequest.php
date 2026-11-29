<?php

namespace App\Http\Requests;

use App\Models\TimetableSession;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SessionWriteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'version_id' => ['required', 'string', 'exists:timetable_versions,public_id'],
            'module_id' => ['required', 'string', 'exists:modules,public_id'],
            'type' => ['required', 'string', 'max:40'],
            'category' => ['required', Rule::in([
                TimetableSession::CATEGORY_REGULAR,
                TimetableSession::CATEGORY_DS,
                TimetableSession::CATEGORY_RETAKE,
            ])],
            'kind' => ['required', Rule::in([TimetableSession::KIND_RECURRING, TimetableSession::KIND_ONE_OFF])],
            'day_of_week' => ['exclude_unless:kind,recurring', 'required', 'integer', 'between:1,7'],
            'event_date' => ['exclude_unless:kind,one_off', 'required', 'date_format:Y-m-d'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i'],
            'valid_from' => ['exclude_unless:kind,recurring', 'required', 'date_format:Y-m-d'],
            'valid_to' => ['exclude_unless:kind,recurring', 'nullable', 'date_format:Y-m-d', 'after_or_equal:valid_from'],
            'mode' => ['required', Rule::in([TimetableSession::MODE_ONSITE, TimetableSession::MODE_ONLINE])],
            'room_id' => ['exclude_if:mode,online', 'required', 'string', 'exists:rooms,public_id'],
            'group_ids' => ['required', 'array', 'min:1'],
            'group_ids.*' => ['required', 'string', 'distinct', 'exists:student_groups,public_id'],
            'teacher_ids' => ['required', 'array', 'min:1'],
            'teacher_ids.*' => ['required', 'string', 'distinct', 'exists:users,public_id'],
            'notes' => ['nullable', 'string', 'max:5000'],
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
            if (in_array($this->input('category'), [TimetableSession::CATEGORY_DS, TimetableSession::CATEGORY_RETAKE], true)
                && $this->input('kind') !== TimetableSession::KIND_ONE_OFF) {
                $validator->errors()->add('kind', 'Une séance de DS ou de rattrapage doit être ponctuelle.');
            }
        }];
    }
}
