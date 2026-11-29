<?php

namespace App\Scheduling;

class TeacherUnavailabilitySlot
{
    public function __construct(
        public readonly int|string $id,
        public readonly int|string $teacherId,
        public readonly string $kind,
        public readonly ?int $weekday,
        public readonly ?string $date,
        public readonly string $startTime,
        public readonly string $endTime,
    ) {}
}
