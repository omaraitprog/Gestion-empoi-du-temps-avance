<?php

namespace App\Services\PublicApi;

use App\Models\Room;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class FreeRoomSearchService
{
    public function __construct(private readonly OccurrenceExpander $expander) {}

    /**
     * @return array{
     *     date: string,
     *     start: string,
     *     end: string,
     *     filters: array{min_capacity: int|null, type: string|null, building: string|null},
     *     free: list<array<string, mixed>>,
     *     occupied: list<array<string, mixed>>
     * }
     */
    public function search(string $date, string $start, string $end, ?int $minCapacity = null, ?string $type = null, ?string $building = null): array
    {
        $day = Carbon::parse($date)->startOfDay();
        $startTime = $this->normalizeTime($start, 'start');
        $endTime = $this->normalizeTime($end, 'end');
        if ($endTime <= $startTime) {
            throw ValidationException::withMessages([
                'end' => ['L’heure de fin doit être postérieure à l’heure de début.'],
            ]);
        }

        $roomsQuery = Room::query()->where('active', true)->orderBy('name');
        if ($minCapacity !== null) {
            $roomsQuery->where('capacity', '>=', $minCapacity);
        }
        if ($type !== null && $type !== '') {
            $roomsQuery->where('type', $type);
        }
        if ($building !== null && $building !== '') {
            $roomsQuery->where('building', $building);
        }
        /** @var Collection<int, Room> $rooms */
        $rooms = $roomsQuery->get();

        $busyRoomIds = $this->busyRoomIds($day, $startTime, $endTime);

        $free = [];
        $occupied = [];
        foreach ($rooms as $room) {
            $payload = [
                'id' => $room->public_id,
                'name' => $room->name,
                'building' => $room->building,
                'capacity' => $room->capacity,
                'type' => $room->type,
            ];
            if (isset($busyRoomIds[$room->id])) {
                $occupied[] = $payload + ['busy_with' => $busyRoomIds[$room->id]];
            } else {
                $free[] = $payload;
            }
        }

        return [
            'date' => $day->toDateString(),
            'start' => $startTime,
            'end' => $endTime,
            'filters' => [
                'min_capacity' => $minCapacity,
                'type' => $type,
                'building' => $building,
            ],
            'free' => $free,
            'occupied' => $occupied,
        ];
    }

    /**
     * @return array<int, list<array{module: string, program: string, start: string, end: string}>>
     */
    private function busyRoomIds(Carbon $day, string $startTime, string $endTime): array
    {
        $versions = TimetableVersion::query()
            ->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->with([
                'sessions' => fn ($q) => $q
                    ->where('mode', TimetableSession::MODE_ONSITE)
                    ->whereNotNull('room_id'),
                'sessions.module',
                'sessions.room',
                'sessions.groups',
                'sessions.teachers',
                'sessions.version.annualTrack.program',
            ])
            ->get();

        $sessions = $versions->flatMap(function (TimetableVersion $version) {
            $version->sessions->each(fn ($session) => $session->setRelation('version', $version));

            return $version->sessions;
        })->unique('id')->values();

        $occurrences = $this->expander->expandSessions($sessions, $day->copy(), $day->copy());

        $roomsByPublicId = Room::query()
            ->whereIn('public_id', collect($occurrences)->pluck('room.id')->filter()->unique()->all())
            ->get()
            ->keyBy('public_id');

        $busy = [];
        foreach ($occurrences as $occurrence) {
            $room = $occurrence['room'] ?? null;
            if (! is_array($room) || ! isset($room['id'])) {
                continue;
            }
            $occStart = substr((string) $occurrence['start'], 0, 5);
            $occEnd = substr((string) $occurrence['end'], 0, 5);
            if (! $this->intervalsOverlap($startTime, $endTime, $occStart, $occEnd)) {
                continue;
            }

            $roomModel = $roomsByPublicId->get($room['id']);
            if (! $roomModel) {
                continue;
            }

            $busy[$roomModel->id][] = [
                'module' => (string) ($occurrence['module'] ?? ''),
                'program' => (string) ($occurrence['program'] ?? ''),
                'start' => $occStart,
                'end' => $occEnd,
            ];
        }

        return $busy;
    }

    private function intervalsOverlap(string $aStart, string $aEnd, string $bStart, string $bEnd): bool
    {
        return $aStart < $bEnd && $bStart < $aEnd;
    }

    private function normalizeTime(string $value, string $field): string
    {
        if (! preg_match('/^\d{2}:\d{2}$/', $value)) {
            throw ValidationException::withMessages([
                $field => ['Format horaire attendu : HH:MM.'],
            ]);
        }

        return $value;
    }
}
