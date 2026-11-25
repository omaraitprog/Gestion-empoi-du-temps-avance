<?php

namespace App\Enums;

enum SeanceType: string
{
    case Cours = 'cours';
    case Td = 'td';
    case Tp = 'tp';

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
