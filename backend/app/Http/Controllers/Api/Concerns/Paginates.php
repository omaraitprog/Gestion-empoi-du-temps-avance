<?php

namespace App\Http\Controllers\Api\Concerns;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

trait Paginates
{
    protected function paginate(Builder $query, Request $request, int $default = 20): LengthAwarePaginator
    {
        $perPage = min(100, max(1, (int) $request->integer('per_page', $default)));

        return $query->paginate($perPage)->withQueryString();
    }
}
