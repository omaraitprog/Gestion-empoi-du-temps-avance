<?php

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Directeur = 'directeur';
    case Surveillant = 'surveillant';
    case Enseignant = 'enseignant';
    case Etudiant = 'etudiant';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrateur',
            self::Directeur => 'Directeur',
            self::Surveillant => 'Surveillant',
            self::Enseignant => 'Enseignant',
            self::Etudiant => 'Étudiant',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
