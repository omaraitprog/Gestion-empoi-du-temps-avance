<?php

namespace App\Enums;

enum SalleType: string
{
    case Amphi = 'amphi';
    case Cours = 'cours';
    case Tp = 'tp';

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
