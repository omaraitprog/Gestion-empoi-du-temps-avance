<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class JourBloque extends Model
{
    protected $table = 'jours_bloques';

    protected $fillable = ['date', 'motif'];

    protected function casts(): array
    {
        return [
            'date' => 'date',
        ];
    }
}
