<?php

namespace App\Scheduling;

class CandidateRoom
{
    public function __construct(
        public readonly int|string $id,
        public readonly ?int $capacity = null,
        public readonly ?string $type = null,
        public readonly string $name = '',
    ) {}
}
