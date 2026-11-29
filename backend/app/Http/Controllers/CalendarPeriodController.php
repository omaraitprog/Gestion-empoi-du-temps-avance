<?php

namespace App\Http\Controllers;

use App\Http\Requests\CalendarPeriodRequest;
use App\Models\CalendarPeriod;
use App\Models\Department;
use App\Models\User;
use App\Models\UserRole;
use App\Services\PublicApi\PublicTimetableService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CalendarPeriodController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = CalendarPeriod::query()->with('department')->whereIn('type', [
            CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE, CalendarPeriod::TYPE_DEFENSE,
        ]);
        $actor = $request->user();
        if (! $actor->isAdmin()) {
            $departmentIds = $actor->roles()->where('role', UserRole::COORDINATOR)->pluck('department_id');
            $query->where(fn ($periods) => $periods->whereNull('department_id')->orWhereIn('department_id', $departmentIds));
        }

        return response()->json(['data' => $query->orderBy('start_date')->orderBy('id')->get()->map(fn (CalendarPeriod $period) => $this->serialize($period))]);
    }

    public function store(CalendarPeriodRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data = $this->normalizeAndAuthorize($request->user(), $data);
        $period = CalendarPeriod::query()->create($data)->load('department');
        PublicTimetableService::invalidateCalendarPeriods();

        return response()->json(['data' => $this->serialize($period)], 201);
    }

    public function update(CalendarPeriodRequest $request, string $calendarPeriod): JsonResponse
    {
        $period = CalendarPeriod::query()->with('department')->where('public_id', $calendarPeriod)->firstOrFail();
        $data = array_merge($period->only(['type', 'label', 'start_date', 'end_date', 'department_id']), $request->validated());
        $data = $this->normalizeAndAuthorize($request->user(), $data, $period);

        DB::transaction(function () use ($period, $data) {
            $locked = CalendarPeriod::query()->whereKey($period->id)->lockForUpdate()->firstOrFail();
            $locked->update($data);
        });
        PublicTimetableService::invalidateCalendarPeriods();

        return response()->json(['data' => $this->serialize($period->fresh()->load('department'))]);
    }

    public function destroy(Request $request, string $calendarPeriod): JsonResponse
    {
        $period = CalendarPeriod::query()->where('public_id', $calendarPeriod)->firstOrFail();
        $this->authorizeManagement($request->user(), $period->type, $period->department_id);
        $period->delete();
        PublicTimetableService::invalidateCalendarPeriods();

        return response()->json([], 204);
    }

    /** @param array<string, mixed> $data @return array<string, mixed> */
    private function normalizeAndAuthorize(User $actor, array $data, ?CalendarPeriod $existing = null): array
    {
        $type = $data['type'];
        if (in_array($type, [CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE], true)) {
            if (isset($data['department_id']) && $data['department_id'] !== null) {
                throw ValidationException::withMessages(['department_id' => 'Les périodes DS et rattrapage sont communes à toute l’école.']);
            }
            $data['department_id'] = null;
        } else {
            if (empty($data['department_id'])) {
                throw ValidationException::withMessages(['department_id' => 'Une période de soutenances doit être rattachée à un département.']);
            }
        }

        if ($existing) {
            $this->authorizeManagement($actor, $existing->type, $existing->department_id);
        }
        $this->authorizeManagement($actor, $type, $data['department_id'] ?? null);

        return $data;
    }

    private function authorizeManagement(User $actor, string $type, ?int $departmentId): void
    {
        if ($actor->isAdmin()) {
            return;
        }

        abort_unless($type === CalendarPeriod::TYPE_DEFENSE, 403, 'Seul un administrateur peut gérer les périodes DS et rattrapage.');
        abort_unless($departmentId !== null && $actor->hasRole(UserRole::COORDINATOR, $departmentId), 403, 'Vous ne pouvez gérer que les soutenances de votre département.');
    }

    /** @return array<string, mixed> */
    private function serialize(CalendarPeriod $period): array
    {
        return [
            'id' => $period->public_id,
            'type' => $period->type,
            'label' => $period->label,
            'start_date' => $period->start_date?->toDateString(),
            'end_date' => $period->end_date?->toDateString(),
            'department_id' => $period->department_id,
            'department' => $period->department?->name,
        ];
    }
}
