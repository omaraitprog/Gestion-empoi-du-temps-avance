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
            'label' => self::labelFor($this->type),
            'resource_id' => $this->resourceId,
            'session_id' => $this->conflictingSessionId,
            'period' => $this->period,
            'period_label' => self::periodLabel($this->period),
            'message' => $this->message,
            'severity' => $this->severity,
        ];
    }

    public static function labelFor(string $type): string
    {
        return match ($type) {
            ConflictDetector::ROOM => 'Salle',
            ConflictDetector::TEACHER => 'Enseignant',
            ConflictDetector::GROUP => 'Groupe',
            ConflictDetector::GROUP_HIERARCHY => 'Groupes déjà inclus l’un dans l’autre',
            ConflictDetector::UNAVAILABILITY => 'Indisponibilité',
            ConflictDetector::CAPACITY => 'Capacité',
            ConflictDetector::CAPACITY_WARNING => 'Capacité (avertissement)',
            ConflictDetector::ROOM_TYPE => 'Type de salle',
            'resource_busy' => 'Ressource occupée',
            default => $type,
        };
    }

    /** @param array<string, string|int|null> $period */
    public static function periodLabel(array $period): string
    {
        $start = (string) ($period['start_time'] ?? '');
        $end = (string) ($period['end_time'] ?? '');
        $range = ($start !== '' && $end !== '') ? $start.'–'.$end : '';

        if (! empty($period['date'])) {
            return trim((string) $period['date'].($range !== '' ? ' · '.$range : ''));
        }

        $weekdays = [
            1 => 'Lundi',
            2 => 'Mardi',
            3 => 'Mercredi',
            4 => 'Jeudi',
            5 => 'Vendredi',
            6 => 'Samedi',
            7 => 'Dimanche',
        ];
        $weekday = isset($period['weekday']) ? ($weekdays[(int) $period['weekday']] ?? null) : null;
        $parts = array_filter([$weekday, $range !== '' ? $range : null]);
        $from = $period['valid_from'] ?? null;
        $to = $period['valid_to'] ?? null;
        if ($from || $to) {
            $parts[] = sprintf('%s → %s', $from ?: '…', $to ?: '…');
        }

        return $parts !== [] ? implode(' · ', $parts) : '';
    }
}
