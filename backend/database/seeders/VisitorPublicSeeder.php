<?php

namespace Database\Seeders;

use App\Models\Announcement;
use App\Models\AnnualTrack;
use App\Models\CalendarPeriod;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use App\Services\PublicApi\PublishedPdfService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class VisitorPublicSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            throw new \RuntimeException('Les données publiques pilotes ne peuvent pas être chargées en production.');
        }
        if (! app()->environment('local') && ! app()->environment('testing')) {
            return;
        }

        $this->call(PilotDataSeeder::class);

        CalendarPeriod::query()->firstOrCreate(
            ['label' => 'Semaine de DS S1'],
            [
                'type' => CalendarPeriod::TYPE_DS,
                'start_date' => '2026-12-14',
                'end_date' => '2026-12-20',
            ]
        );
        CalendarPeriod::query()->firstOrCreate(
            ['label' => 'Semaine de rattrapages S1'],
            [
                'type' => CalendarPeriod::TYPE_RETAKE,
                'start_date' => '2026-12-21',
                'end_date' => '2026-12-27',
            ]
        );

        $admin = User::query()->where('email', 'admin@univ.local')->first()
            ?? User::factory()->create(['email' => 'admin@univ.local', 'name' => 'Admin']);
        if (! $admin->hasRole(UserRole::ADMIN)) {
            $admin->assignRole(UserRole::ADMIN);
        }

        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->first()
            ?? User::query()->whereHas('roles', fn ($q) => $q->where('role', UserRole::TEACHER))->first();

        foreach (['GLIN', 'GLIN-TA', 'MCD-TA', 'CDL2'] as $code) {
            $program = Program::query()->where('code', $code)->first();
            if (! $program) {
                continue;
            }
            $track = AnnualTrack::query()->where('program_id', $program->id)->first();
            if (! $track) {
                continue;
            }

            $version = TimetableVersion::query()->firstOrCreate(
                ['annual_track_id' => $track->id, 'number' => 1],
                [
                    'status' => TimetableVersion::STATUS_PUBLISHED,
                    'effective_from' => '2026-09-15',
                    'reason' => 'Publication initiale pilote',
                    'created_by' => $admin->id,
                ]
            );
            if ($version->status !== TimetableVersion::STATUS_PUBLISHED) {
                $version->update([
                    'status' => TimetableVersion::STATUS_PUBLISHED,
                    'effective_from' => '2026-09-15',
                    'reason' => 'Publication initiale pilote',
                ]);
            }

            if ($version->sessions()->exists()) {
                app(PublishedPdfService::class)->generateAndStore($version);
                continue;
            }

            $module = Module::query()->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $track->id))->first()
                ?? Module::query()->first();
            $group = StudentGroup::query()->where('annual_track_id', $track->id)->where('kind', 'promotion')->first()
                ?? StudentGroup::query()->where('annual_track_id', $track->id)->first();
            $room = Room::query()->where('name', 'Amphi 1')->first() ?? Room::query()->first();

            if (! $module || ! $group || ! $teacher) {
                continue;
            }

            $session = TimetableSession::query()->create([
                'timetable_version_id' => $version->id,
                'module_id' => $module->id,
                'type' => 'Cours',
                'category' => TimetableSession::CATEGORY_REGULAR,
                'kind' => TimetableSession::KIND_RECURRING,
                'day_of_week' => $code === 'GLIN-TA' ? 2 : 1,
                'start_time' => $code === 'GLIN-TA' ? '18:30' : '08:30',
                'end_time' => $code === 'GLIN-TA' ? '21:30' : '10:15',
                'valid_from' => '2026-09-15',
                'valid_to' => '2027-01-31',
                'mode' => TimetableSession::MODE_ONSITE,
                'room_id' => $room?->id,
            ]);
            $session->groups()->sync([$group->id]);
            $session->teachers()->sync([$teacher->id]);

            $exam = TimetableSession::query()->create([
                'timetable_version_id' => $version->id,
                'module_id' => $module->id,
                'type' => 'DS',
                'category' => TimetableSession::CATEGORY_DS,
                'kind' => TimetableSession::KIND_ONE_OFF,
                'event_date' => '2026-12-15',
                'start_time' => '09:00',
                'end_time' => '11:00',
                'mode' => TimetableSession::MODE_ONSITE,
                'room_id' => $room?->id,
            ]);
            $exam->groups()->sync([$group->id]);
            $exam->teachers()->sync([$teacher->id]);

            app(PublishedPdfService::class)->generateAndStore($version->fresh());
        }

        $glin = Program::query()->where('code', 'GLIN')->first();
        $glinTrack = $glin ? AnnualTrack::query()->where('program_id', $glin->id)->first() : null;
        if ($glinTrack && $teacher) {
            Announcement::query()->firstOrCreate(
                [
                    'annual_track_id' => $glinTrack->id,
                    'body' => 'Séance en ligne exceptionnelle — connexion via le lien réservé aux étudiants.',
                ],
                [
                    'author_user_id' => $teacher->id,
                    'type' => 'online',
                    'occurrence_date' => '2026-12-01',
                    'start_time' => '08:30',
                    'end_time' => '10:15',
                    'online_url' => 'https://meet.example.edu/glin-demo',
                    'status' => Announcement::STATUS_VALIDATED,
                    'validated_by' => $admin->id,
                    'validated_at' => now(),
                ]
            );
            Announcement::query()->firstOrCreate(
                [
                    'annual_track_id' => $glinTrack->id,
                    'body' => 'Avis en attente — ne doit pas apparaître publiquement.',
                ],
                [
                    'author_user_id' => $teacher->id,
                    'type' => 'cancel',
                    'occurrence_date' => '2026-12-02',
                    'status' => Announcement::STATUS_PROPOSED,
                ]
            );
        }

        User::query()->firstOrCreate(
            ['email' => 'etudiant.demo@edu.uiz.ac.ma'],
            [
                'name' => 'Étudiant Démo',
                'password' => Hash::make(Str::random(48)),
                'active' => true,
            ]
        );
    }
}
