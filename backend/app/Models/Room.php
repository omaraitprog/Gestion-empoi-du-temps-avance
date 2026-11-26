<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Room extends Model
{
    protected $fillable = ['name', 'building', 'capacity', 'type', 'active'];
    protected function casts(): array { return ['capacity' => 'integer', 'active' => 'boolean']; }

    public function setNameAttribute(string $value): void
    {
        $this->attributes['name'] = self::normalizeName($value);
    }

    public static function normalizeName(string $value): string
    {
        $normalized = Str::squish(preg_replace('/\s*-\s*/u', '-', $value) ?? $value);

        return Str::title($normalized);
    }
}
