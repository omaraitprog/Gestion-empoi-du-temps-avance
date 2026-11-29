<?php

namespace App\Scheduling;

class Conflict
{
    public const SEVERITY_ERROR = 'error';

    public const SEVERITY_WARNING = 'warning';

    /**
     * @param  array<string, string|int|null>  $period
     */
    public function __construct(
        public readonly string $type,
        public readonly int|string|null $resourceId,
        public readonly int|string|null $conflictingSessionId,
        public readonly array $period,
        public readonly string $message,
        public readonly string $severity = self::SEVERITY_ERROR,
    ) {}

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return [
            'type' => $this->type,
            'resource_id' => $this->resourceId,
            'session_id' => $this->conflictingSessionId,
            'period' => $this->period,
            'message' => $this->message,
            'severity' => $this->severity,
        ];
    }
}
