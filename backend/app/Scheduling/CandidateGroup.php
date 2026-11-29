<?php

namespace App\Scheduling;

class CandidateGroup
{
    /**
     * @param  list<int|string>  $ancestorIds  Ancestors from the immediate parent to the root.
     */
    public function __construct(
        public readonly int|string $id,
        public readonly int|string|null $parentId = null,
        public readonly ?int $size = null,
        public readonly int|string|null $trackId = null,
        public readonly int|string|null $departmentId = null,
        public readonly string $name = '',
        public readonly array $ancestorIds = [],
    ) {}
}
