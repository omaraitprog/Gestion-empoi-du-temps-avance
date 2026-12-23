<?php

namespace App\Services\PublicApi;

use Carbon\Carbon;

class IcalFeedService
{
    public function __construct(private readonly PublicTimetableService $timetable) {}

    public function feed(?string $offering, ?string $group, ?string $teacher, ?string $room, string $from, string $to): string
    {
        $payload = $this->timetable->timetable($offering, $group, $teacher, $room, $from, $to);
        $calendarName = $this->calendarName($payload);
        $now = Carbon::now('UTC')->format('Ymd\THis\Z');

        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//EST Agadir//Emplois du temps//FR',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'X-WR-CALNAME:'.$this->escapeText($calendarName),
            'X-WR-TIMEZONE:Africa/Casablanca',
        ];

        foreach ($payload['occurrences'] as $occurrence) {
            $uid = sprintf(
                '%s-%s@emplois-du-temps.esta',
                $occurrence['id'],
                str_replace('-', '', $occurrence['date']),
            );
            $dtStart = $this->formatLocal($occurrence['date'], $occurrence['start']);
            $dtEnd = $this->formatLocal($occurrence['date'], $occurrence['end']);
            $summary = trim(($occurrence['module'] ?? '').' · '.($occurrence['type'] ?? ''));
            $location = ($occurrence['online'] ?? false)
                ? 'En ligne'
                : (string) ($occurrence['room']['name'] ?? '');
            $teachers = collect($occurrence['teachers'] ?? [])->pluck('name')->implode(', ');
            $groups = collect($occurrence['groups'] ?? [])->pluck('name')->implode(', ');
            $description = trim(implode('\\n', array_filter([
                $teachers !== '' ? 'Enseignant(s) : '.$teachers : null,
                $groups !== '' ? 'Groupe(s) : '.$groups : null,
                isset($occurrence['program']) ? 'Filière : '.$occurrence['program'] : null,
            ])));

            $lines[] = 'BEGIN:VEVENT';
            $lines[] = 'UID:'.$uid;
            $lines[] = 'DTSTAMP:'.$now;
            $lines[] = 'DTSTART;TZID=Africa/Casablanca:'.$dtStart;
            $lines[] = 'DTEND;TZID=Africa/Casablanca:'.$dtEnd;
            $lines[] = 'SUMMARY:'.$this->escapeText($summary);
            if ($location !== '') {
                $lines[] = 'LOCATION:'.$this->escapeText($location);
            }
            if ($description !== '') {
                $lines[] = 'DESCRIPTION:'.$this->escapeText($description);
            }
            $lines[] = 'END:VEVENT';
        }

        $lines[] = 'END:VCALENDAR';

        return implode("\r\n", $lines)."\r\n";
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function calendarName(array $payload): string
    {
        $parts = ['EST Agadir'];
        if (! empty($payload['offering']['code'])) {
            $parts[] = (string) $payload['offering']['code'];
        }
        if (! empty($payload['version']['number'])) {
            $parts[] = 'v'.$payload['version']['number'];
        }

        return implode(' — ', $parts);
    }

    private function formatLocal(string $date, string $time): string
    {
        $time = substr($time, 0, 5);

        return str_replace('-', '', $date).'T'.str_replace(':', '', $time).'00';
    }

    private function escapeText(string $value): string
    {
        return str_replace(
            ['\\', ';', ',', "\n", "\r"],
            ['\\\\', '\\;', '\\,', '\\n', ''],
            $value,
        );
    }
}
