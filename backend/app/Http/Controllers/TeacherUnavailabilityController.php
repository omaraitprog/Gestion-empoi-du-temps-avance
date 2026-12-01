<?php

namespace App\Http\Controllers;

use App\Http\Requests\TeacherUnavailabilityRequest;
use App\Models\TeacherUnavailability;
use App\Models\UserRole;
use App\Services\TeacherUnavailabilityOverlapFinder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeacherUnavailabilityController extends Controller
{
    public function __construct(private readonly TeacherUnavailabilityOverlapFinder $overlaps) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = TeacherUnavailability::query()->with('teacher:id,public_id,name');

        if ($user->isAdmin()) {
            // Administrators can consult all teachers.
        } elseif ($user->hasRole(UserRole::COORDINATOR)) {
            $departmentIds = $user->roles()
                ->where('role', UserRole::COORDINATOR)
                ->whereNotNull('department_id')
                ->pluck('department_id');

            $query->whereHas('teacher.roles', fn ($roles) => $roles
                ->where('role', UserRole::TEACHER)
                ->whereIn('department_id', $departmentIds));
        } else {
            $query->where('user_id', $user->id);
        }

        $items = $query->orderBy('user_id')->orderBy('weekday')->orderBy('date')->orderBy('start_time')
            ->get()
            ->map(fn (TeacherUnavailability $item) => $this->serialize($item));

        return response()->json(['data' => $items]);
    }

    public function store(TeacherUnavailabilityRequest $request): JsonResponse
    {
        $data = $this->normalizedData($request->validated());
        $item = $request->user()->teacherUnavailabilities()->create($data)->load('teacher:id,public_id,name');

        return response()->json(['data' => $this->serialize($item)], 201);
    }

    public function update(TeacherUnavailabilityRequest $request, string $teacherUnavailability): JsonResponse
    {
        $item = TeacherUnavailability::query()->where('public_id', $teacherUnavailability)->firstOrFail();
        $this->ensureOwner($request, $item);
        $item->update($this->normalizedData($request->validated()));
        $item->load('teacher:id,public_id,name');

        return response()->json(['data' => $this->serialize($item)]);
    }

    public function destroy(Request $request, string $teacherUnavailability): JsonResponse
    {
        $item = TeacherUnavailability::query()->where('public_id', $teacherUnavailability)->firstOrFail();
        $this->ensureOwner($request, $item);
        $item->delete();

        return response()->json([], 204);
    }

    private function ensureOwner(Request $request, TeacherUnavailability $item): void
    {
        abort_unless(
            $request->user()->hasRole(UserRole::TEACHER) && $item->user_id === $request->user()->id,
            404
        );
    }

    /** @param array<string, mixed> $data */
    private function normalizedData(array $data): array
    {
        if ($data['kind'] === TeacherUnavailability::KIND_WEEKLY) {
            $data['date'] = null;
        } else {
            $data['weekday'] = null;
        }

        return $data;
    }

    /** @return array<string, mixed> */
    private function serialize(TeacherUnavailability $item): array
    {
        return [
            'id' => $item->public_id,
            'kind' => $item->kind,
            'weekday' => $item->weekday,
            'date' => $item->date?->toDateString(),
            'start_time' => substr((string) $item->start_time, 0, 5),
            'end_time' => substr((string) $item->end_time, 0, 5),
            'note' => $item->note,
            'teacher' => [
                'id' => $item->teacher->public_id,
                'name' => $item->teacher->name,
            ],
            'overlapping_sessions' => $this->overlaps->find($item),
        ];
    }
}
