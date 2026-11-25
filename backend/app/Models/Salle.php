<?php

namespace App\Models;

use App\Enums\SalleType;
use Illuminate\Database\Eloquent\Model;

class Salle extends Model
{
    protected $fillable = ['nom', 'type', 'capacite'];

    protected function casts(): array
    {
        return [
            'type' => SalleType::class,
            'capacite' => 'integer',
        ];
    }
}
