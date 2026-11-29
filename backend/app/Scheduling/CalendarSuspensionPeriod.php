<?php

namespace App\Scheduling;

class CalendarSuspensionPeriod
{
    public function __construct(
        public readonly int|string $id,
        public readonly string $type,
        public readonly string $startDate,
        public readonly string $endDate,
        public readonly int|string|null $departmentId = null,
    ) {}
}
