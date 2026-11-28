<?php

namespace App\Services\PublicApi;

use App\Models\AnnualTrack;
use App\Models\CalendarPeriod;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableVersion;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class PublicTimetableService
{
    public function __construct(private readonly OccurrenceExpander $expander) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function offerings(): array
    {
        return AnnualTrack::query()
            ->where('active', true)
            ->whereHas('publishedVersion')
            ->with(['program.department', 'academicYear', 'publishedVersion', 'groups' => fn ($q) => $q->where('active', true)->with('parent')])
            ->orderBy('id')
            ->get()
            ->map(function (AnnualTrack $track) {
                $version = $track->publishedVersion;

                return [
                    'id' => $track->public_id,
                    'code' => $track->program->code,
                    'name' => $track->program->name,
                    'semester' => $track->semester,
                    'regime' => $track->regime,
                    'department' => $track->program->department->name,
                    'academic_year' => $track->academicYear->label,
                    'version' => [
                        'id' => $version->public_id,
                        'number' => $version->number,
                        'effective_from' => optional($version->effective_from)->toDateString(),
                    ],
                    'groups' => $track->groups->map(fn ($g) => [
                        'id' => $g->public_id,
                        'name' => $g->name,
                        'kind' => $g->kind,
                        'parent_id' => $g->parent?->public_id,
                    ])->values()->all(),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function timetable(?string $offering, ?string $group, ?string $teacher, ?string $room, string $from, string $to): array
    {
        $fromDate = Carbon::parse($from)->startOfDay();
        $toDate = Carbon::parse($to)->startOfDay();
        if ($toDate->lt($fromDate)) {
            throw ValidationException::withMessages([
                'to' => ['La date de fin doit etre posterieure ou egale a la date de debut.'],
            ]);
        }
        if ($fromDate->diffInDays($toDate) > 31) {
            throw ValidationException::withMessages([
                'to' => ['La periode demandee ne peut pas depasser 31 jours.'],
            ]);
        }

        [$version, $filters] = $this->resolveVersion($offering, $group, $teacher, $room);
        $cacheKey = sprintf(
            'public.timetable.%s.%s.%s.%s.%s.%s',
            $version->public_id,
            $fromDate->toDateString(),
            $toDate->toDateString(),
            $filters['group'] ?? '-',
            $filters['teacher'] ?? '-',
            $filters['room'] ?? '-',
        );

        return Cache::remember($cacheKey, now()->addMinutes(10), function () use ($version, $fromDate, $toDate, $filters) {
            $occurrences = $this->expander->expand(
                $version,
                $fromDate,
                $toDate,
                $filters['group'] ?? null,
                $filters['teacher'] ?? null,
                $filters['room'] ?? null,
            );

            $banners = CalendarPeriod::query()
                ->whereIn('type', [CalendarPeriod::TYPE_DS, CalendarPeriod::TYPE_RETAKE])
                ->whereDate('start_date', '<=', $toDate->toDateString())
                ->whereDate('end_date', '>=', $fromDate->toDateString())
                ->orderBy('start_date')
                ->get()
                ->map(fn (CalendarPeriod $period) => [
                    'id' => $period->public_id,
                    'type' => $period->type,
                    'label' => $period->label,
                    'start_date' => $period->start_date->toDateString(),
                    'end_date' => $period->end_date->toDateString(),
                ])
                ->values()
                ->all();

            $version->loadMissing('annualTrack.program');

            return [
                'offering' => [
                    'id' => $version->annualTrack->public_id,
                    'code' => $version->annualTrack->program->code,
                    'name' => $version->annualTrack->program->name,
                    'semester' => $version->annualTrack->semester,
                    'regime' => $version->annualTrack->regime,
                ],
                'version' => [
                    'id' => $version->public_id,
                    'number' => $version->number,
                    'effective_from' => optional($version->effective_from)->toDateString(),
                ],
                'from' => $fromDate->toDateString(),
                'to' => $toDate->toDateString(),
                'suspensions' => $banners,
                'occurrences' => $occurrences,
            ];
        });
    }

    public static function invalidateForVersion(TimetableVersion $version): void
    {
        Cache::flush();
    }

    /**
     * @return array{0: TimetableVersion, 1: array<string, string|null>}
     */
    private function resolveVersion(?string $offering, ?string $group, ?string $teacher, ?string $room): array
    {
        $filters = [
            'group' => $group,
            'teacher' => $teacher,
            'room' => $room,
        ];

        if ($offering) {
            $track = AnnualTrack::query()->where('public_id', $offering)->first();
            if (! $track) {
                throw new NotFoundHttpException('Parcours introuvable.');
            }
            $version = $track->publishedVersion()->first();
            if (! $version) {
                throw new NotFoundHttpException('Aucune version publiee pour ce parcours.');
            }

            return [$version, $filters];
        }

        if ($group) {
            $studentGroup = StudentGroup::query()->where('public_id', $group)->with('annualTrack.publishedVersion')->first();
            if (! $studentGroup || ! $studentGroup->annualTrack?->publishedVersion) {
                throw new NotFoundHttpException('Groupe introuvable.');
            }

            return [$studentGroup->annualTrack->publishedVersion, $filters];
        }

        if ($teacher) {
            $user = User::query()->where('public_id', $teacher)->first();
            if (! $user) {
                throw new NotFoundHttpException('Enseignant introuvable.');
            }
            $version = TimetableVersion::query()
                ->where('status', TimetableVersion::STATUS_PUBLISHED)
                ->whereHas('sessions.teachers', fn ($q) => $q->where('users.id', $user->id))
                ->orderByDesc('effective_from')
                ->first();
            if (! $version) {
                throw new NotFoundHttpException('Aucune version publiee pour cet enseignant.');
            }

            return [$version, $filters];
        }

        if ($room) {
            $roomModel = Room::query()->where('public_id', $room)->first();
            if (! $roomModel) {
                throw new NotFoundHttpException('Salle introuvable.');
            }
            $version = TimetableVersion::query()
                ->where('status', TimetableVersion::STATUS_PUBLISHED)
                ->whereHas('sessions', fn ($q) => $q->where('room_id', $roomModel->id))
                ->orderByDesc('effective_from')
                ->first();
            if (! $version) {
                throw new NotFoundHttpException('Aucune version publiee pour cette salle.');
            }

            return [$version, $filters];
        }

        throw ValidationException::withMessages([
            'offering' => ['Indiquez offering, group, teacher ou room.'],
        ]);
    }
}
