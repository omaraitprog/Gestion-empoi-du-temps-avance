<?php

namespace App\Http\Requests;

use App\Models\Announcement;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AnnouncementStoreRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'session_id' => ['required', 'string', 'exists:timetable_sessions,public_id'],
            'type' => ['required', Rule::in(Announcement::TYPES)],
            'occurrence_date' => ['required', 'date_format:Y-m-d'],
            'start_time' => ['nullable', 'required_with:end_time', 'date_format:H:i'],
            'end_time' => ['nullable', 'required_with:start_time', 'date_format:H:i', 'after:start_time'],
            'room_id' => ['nullable', 'string', 'exists:rooms,public_id'],
            'body' => ['required', 'string', 'max:5000'],
            'online_url' => ['nullable', 'url', 'max:2048'],
        ];
    }
}
