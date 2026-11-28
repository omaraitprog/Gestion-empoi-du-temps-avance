<?php

namespace App\Services\PublicApi;

use App\Models\TimetableVersion;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

class PublishedPdfService
{
    public function __construct(private readonly SimplePdfGenerator $generator) {}

    public function generateAndStore(TimetableVersion $version): ?string
    {
        try {
            $version->loadMissing([
                'annualTrack.program',
                'sessions.module',
                'sessions.room',
                'sessions.teachers',
                'sessions.groups',
            ]);

            $lines = [
                'EST Agadir - Emplois du temps',
                'Parcours : '.$version->annualTrack->program->code.' - '.$version->annualTrack->program->name,
                'Semestre : S'.$version->annualTrack->semester.' | Regime : '.$version->annualTrack->regime,
                'Version : '.$version->number.' | Effet : '.optional($version->effective_from)->toDateString(),
                'Edite le : '.now()->toDateString(),
                str_repeat('-', 72),
            ];

            foreach ($version->sessions()->with(['module', 'room', 'teachers', 'groups'])->orderBy('day_of_week')->orderBy('start_time')->get() as $session) {
                $when = $session->kind === 'recurring'
                    ? 'J'.$session->day_of_week.' '.$this->hm($session->start_time).'-'.$this->hm($session->end_time)
                    : optional($session->event_date)->toDateString().' '.$this->hm($session->start_time).'-'.$this->hm($session->end_time);
                $place = $session->mode === 'online' ? 'En ligne' : ($session->room->name ?? '-');
                $teachers = $session->teachers->pluck('name')->implode(', ');
                $lines[] = trim("{$when} | {$session->module->title} ({$session->type}) | {$teachers} | {$place}");
            }

            $binary = $this->generator->render($lines);
            $path = sprintf('public-timetables/%s/%s.pdf', $version->annualTrack->public_id, $version->public_id);
            Storage::disk('local')->put($path, $binary);
            $version->forceFill(['pdf_path' => $path])->save();

            return $path;
        } catch (Throwable $e) {
            Log::error('Echec generation PDF public', [
                'version' => $version->public_id,
                'error' => $e->getMessage(),
            ]);

            return null;
        }
    }

    public function absolutePath(TimetableVersion $version): ?string
    {
        if (! $version->pdf_path || ! Storage::disk('local')->exists($version->pdf_path)) {
            return null;
        }

        return Storage::disk('local')->path($version->pdf_path);
    }

    private function hm(mixed $time): string
    {
        return substr((string) $time, 0, 5);
    }
}
