<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Room;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RoomController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Room::orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge(['name' => Room::normalizeName((string) $request->input('name'))]);
        $room = Room::create($request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:rooms,name'],
            'building' => ['nullable', 'string', 'max:255'],
            'capacity' => ['required', 'integer', 'min:0'],
            'type' => ['required', Rule::in(['amphi', 'classroom', 'computer', 'lab'])],
        ]));

        return response()->json(['data' => $room], 201);
    }

    public function update(Request $request, Room $room): JsonResponse
    {
        if ($request->has('name')) $request->merge(['name' => Room::normalizeName((string) $request->input('name'))]);
        $room->update($request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100', Rule::unique('rooms', 'name')->ignore($room->id)],
            'building' => ['sometimes', 'nullable', 'string', 'max:255'],
            'capacity' => ['sometimes', 'required', 'integer', 'min:0'],
            'type' => ['sometimes', 'required', Rule::in(['amphi', 'classroom', 'computer', 'lab'])],
            'active' => ['sometimes', 'boolean'],
        ]));

        return response()->json(['data' => $room]);
    }
}
