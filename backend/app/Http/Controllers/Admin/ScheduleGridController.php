<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ScheduleGrid;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ScheduleGridController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => ScheduleGrid::with('slots')->orderBy('regime')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $grid = DB::transaction(function () use ($data) {
            $grid = ScheduleGrid::create(['regime' => $data['regime'], 'name' => $data['name']]);
            $grid->slots()->createMany($data['slots']);
            return $grid;
        });

        return response()->json(['data' => $grid->load('slots')], 201);
    }

    public function update(Request $request, ScheduleGrid $scheduleGrid): JsonResponse
    {
        $data = $this->validated($request, $scheduleGrid);
        DB::transaction(function () use ($scheduleGrid, $data) {
            $scheduleGrid->update(['regime' => $data['regime'], 'name' => $data['name']]);
            $scheduleGrid->slots()->delete();
            $scheduleGrid->slots()->createMany($data['slots']);
        });

        return response()->json(['data' => $scheduleGrid->fresh()->load('slots')]);
    }

    private function validated(Request $request, ?ScheduleGrid $grid = null): array
    {
        $data = $request->validate([
            'regime' => ['required', Rule::in(['initial', 'arranged']), Rule::unique('schedule_grids', 'regime')->ignore($grid?->id)],
            'name' => ['required', 'string', 'max:80'],
            'slots' => ['required', 'array', 'min:1'],
            'slots.*.weekday' => ['required', 'integer', 'between:1,7'],
            'slots.*.starts_at' => ['required', 'date_format:H:i'],
            'slots.*.ends_at' => ['required', 'date_format:H:i'],
        ]);

        $byDay = [];
        foreach ($data['slots'] as $index => $slot) {
            if ($slot['ends_at'] <= $slot['starts_at']) {
                throw ValidationException::withMessages(["slots.$index.ends_at" => 'L’heure de fin doit être après l’heure de début.']);
            }
            $byDay[$slot['weekday']][] = $slot;
        }

        foreach ($byDay as $slots) {
            usort($slots, fn (array $left, array $right) => strcmp($left['starts_at'], $right['starts_at']));
            for ($index = 1; $index < count($slots); $index++) {
                if ($slots[$index]['starts_at'] < $slots[$index - 1]['ends_at']) {
                    throw ValidationException::withMessages(['slots' => 'Les plages horaires d’une même journée ne doivent pas se chevaucher.']);
                }
            }
        }

        return $data;
    }
}
