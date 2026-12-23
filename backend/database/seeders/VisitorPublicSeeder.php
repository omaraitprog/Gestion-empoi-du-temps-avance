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
            throw new \RuntimeException('Les donnees publiques pilotes ne peuvent pas etre chargees en production.');
        }
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $this->call(PilotDataSeeder::class);

        CalendarPeriod::query()->firstOrCreate(
            ['label' => 'Semaine de DS S1'],
            ['type' => CalendarPeriod::TYPE_DS, 'start_date' => '2026-12-14', 'end_date' => '2026-12-20']
        );
        CalendarPeriod::query()->firstOrCreate(
            ['label' => 'Semaine de rattrapages S1'],
            ['type' => CalendarPeriod::TYPE_RETAKE, 'start_date' => '2026-12-21', 'end_date' => '2026-12-27']
        );

        $admin = User::query()->where('email', 'admin@univ.local')->first()
            ?? User::factory()->create(['email' => 'admin@univ.local', 'name' => 'Admin']);
        if (! $admin->hasRole(UserRole::ADMIN)) {
            $admin->assignRole(UserRole::ADMIN);
        }

        $teachers = User::query()
            ->whereHas('roles', fn ($q) => $q->where('role', UserRole::TEACHER))
            ->orderBy('email')
            ->get()
            ->values();

        if ($teachers->isEmpty()) {
            return;
        }

        $rooms = Room::query()->get()->keyBy(fn (Room $room) => strtolower($room->name));

        $this->seedTrackSchedule('GLIN', $admin, $teachers, $rooms, $this->glinSchedule());
        $this->seedTrackSchedule('GLIN-TA', $admin, $teachers, $rooms, $this->glinTaSchedule());
        $this->seedTrackSchedule('MCD-TA', $admin, $teachers, $rooms, $this->mcdTaSchedule());
        $this->seedTrackSchedule('CDL2', $admin, $teachers, $rooms, $this->cdl2Schedule());
        Module::syncTeachersFromSessions();

        $glinTrack = $this->trackByCode('GLIN');
        if ($glinTrack) {
            Announcement::query()->firstOrCreate(
                [
                    'annual_track_id' => $glinTrack->id,
                    'body' => 'Seance en ligne exceptionnelle — connexion via le lien reserve aux etudiants.',
                ],
                [
                    'author_user_id' => $teachers[2]->id,
                    'type' => 'online',
                    'occurrence_date' => '2026-12-01',
                    'start_time' => '14:30',
                    'end_time' => '16:15',
                    'online_url' => 'https://meet.example.edu/glin-reseaux',
                    'status' => Announcement::STATUS_VALIDATED,
                    'validated_by' => $admin->id,
                    'validated_at' => now(),
                ]
            );
            Announcement::query()->firstOrCreate(
                [
                    'annual_track_id' => $glinTrack->id,
                    'body' => 'Avis en attente — ne doit pas apparaitre publiquement.',
                ],
                [
                    'author_user_id' => $teachers[0]->id,
                    'type' => 'cancel',
                    'occurrence_date' => '2026-12-02',
                    'status' => Announcement::STATUS_PROPOSED,
                ]
            );
        }

        User::query()->firstOrCreate(
            ['email' => 'etudiant.demo@edu.uiz.ac.ma'],
            [
                'name' => 'Etudiant Demo',
                'password' => Hash::make(Str::random(48)),
                'active' => true,
            ]
        );
    }

    /**
     * @param  \Illuminate\Support\Collection<int, User>  $teachers
     * @param  \Illuminate\Support\Collection<string, Room>  $rooms
     * @param  list<array<string, mixed>>  $definitions
     */
    private function seedTrackSchedule(string $code, User $admin, $teachers, $rooms, array $definitions): void
    {
        $track = $this->trackByCode($code);
        if (! $track) {
            return;
        }

        $version = TimetableVersion::query()->updateOrCreate(
            ['annual_track_id' => $track->id, 'number' => 1],
            [
                'status' => TimetableVersion::STATUS_PUBLISHED,
                'effective_from' => '2026-09-15',
                'reason' => 'Publication initiale pilote — emploi du temps complet',
                'created_by' => $admin->id,
            ]
        );

        // Recree les seances pour garantir un calendrier dense (idempotent).
        foreach ($version->sessions as $existing) {
            $existing->groups()->detach();
            $existing->teachers()->detach();
            $existing->delete();
        }

        $modules = Module::query()
            ->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $track->id))
            ->get()
            ->keyBy('title');

        $groups = StudentGroup::query()
            ->where('annual_track_id', $track->id)
            ->get()
            ->keyBy('name');

        $promotion = $groups->get($code) ?? $groups->first();

        foreach ($definitions as $index => $definition) {
            $module = $modules->get($definition['module'])
                ?? Module::query()->firstOrCreate(
                    ['code' => $code.'-AUTO'.$index],
                    ['title' => $definition['module'], 'active' => true]
                );
            $module->annualTracks()->syncWithoutDetaching([$track->id]);

            $roomName = isset($definition['room']) ? Room::normalizeName($definition['room']) : null;
            $room = $roomName ? ($rooms->get(strtolower($roomName)) ?? Room::query()->where('name', $roomName)->first()) : null;

            $session = TimetableSession::query()->create([
                'timetable_version_id' => $version->id,
                'module_id' => $module->id,
                'type' => $definition['type'],
                'category' => $definition['category'] ?? TimetableSession::CATEGORY_REGULAR,
                'kind' => $definition['kind'] ?? TimetableSession::KIND_RECURRING,
                'day_of_week' => $definition['day'] ?? null,
                'event_date' => $definition['event_date'] ?? null,
                'start_time' => $definition['start'],
                'end_time' => $definition['end'],
                'valid_from' => $definition['valid_from'] ?? '2026-09-15',
                'valid_to' => $definition['valid_to'] ?? '2027-01-31',
                'mode' => ($definition['online'] ?? false) ? TimetableSession::MODE_ONLINE : TimetableSession::MODE_ONSITE,
                'room_id' => ($definition['online'] ?? false) ? null : $room?->id,
            ]);

            $groupNames = $definition['groups'] ?? [$promotion?->name];
            $groupIds = collect($groupNames)
                ->map(fn ($name) => $groups->get($name)?->id ?? $promotion?->id)
                ->filter()
                ->unique()
                ->values()
                ->all();
            $session->groups()->sync($groupIds ?: array_filter([$promotion?->id]));

            $teacherIndexes = $definition['teachers'] ?? [0];
            $teacherIds = collect($teacherIndexes)
                ->map(fn ($i) => $teachers[$i % $teachers->count()]->id)
                ->unique()
                ->values()
                ->all();
            $session->teachers()->sync($teacherIds);
        }

        app(PublishedPdfService::class)->generateAndStore($version->fresh());
    }

    private function trackByCode(string $code): ?AnnualTrack
    {
        $program = Program::query()->where('code', $code)->first();

        return $program
            ? AnnualTrack::query()->where('program_id', $program->id)->first()
            : null;
    }

    /**
     * Emploi du temps type formation initiale (créneaux EST Agadir).
     *
     * @return list<array<string, mixed>>
     */
    private function glinSchedule(): array
    {
        return [
            // Lundi
            ['module' => 'Algorithmique avancee', 'type' => 'Cours', 'day' => 1, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 1', 'teachers' => [0]],
            ['module' => 'Bases de donnees', 'type' => 'TD', 'day' => 1, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO2', 'groups' => ['G1'], 'teachers' => [1]],
            ['module' => 'Bases de donnees', 'type' => 'TD', 'day' => 1, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO3', 'groups' => ['G2'], 'teachers' => [2]],
            ['module' => 'Developpement web', 'type' => 'TP', 'day' => 1, 'start' => '14:30', 'end' => '16:15', 'room' => 'INFO4', 'groups' => ['G1'], 'teachers' => [3]],
            ['module' => 'Developpement web', 'type' => 'TP', 'day' => 1, 'start' => '16:30', 'end' => '18:15', 'room' => 'INFO4', 'groups' => ['G2'], 'teachers' => [3]],
            // Mardi
            ['module' => 'Reseaux informatiques', 'type' => 'Cours', 'day' => 2, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 2', 'teachers' => [2]],
            ['module' => 'Systemes d exploitation', 'type' => 'TD', 'day' => 2, 'start' => '10:30', 'end' => '12:15', 'room' => 'Salle 101', 'teachers' => [4]],
            ['module' => 'Reseaux informatiques', 'type' => 'TP', 'day' => 2, 'start' => '14:30', 'end' => '16:15', 'room' => 'INFO6', 'groups' => ['G1'], 'teachers' => [2]],
            ['module' => 'Reseaux informatiques', 'type' => 'TP', 'day' => 2, 'start' => '16:30', 'end' => '18:15', 'room' => 'INFO6', 'groups' => ['G2'], 'teachers' => [2]],
            // Mercredi
            ['module' => 'Genie logiciel', 'type' => 'Cours', 'day' => 3, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 1', 'teachers' => [5]],
            ['module' => 'Developpement web', 'type' => 'Cours', 'day' => 3, 'start' => '10:30', 'end' => '12:15', 'room' => 'Amphi 2', 'teachers' => [3]],
            ['module' => 'Algorithmique avancee', 'type' => 'TD', 'day' => 3, 'start' => '14:30', 'end' => '16:15', 'room' => 'Salle 102', 'groups' => ['G1'], 'teachers' => [0]],
            ['module' => 'Algorithmique avancee', 'type' => 'TD', 'day' => 3, 'start' => '14:30', 'end' => '16:15', 'room' => 'Salle 103', 'groups' => ['G2'], 'teachers' => [1]],
            // Jeudi
            ['module' => 'Bases de donnees', 'type' => 'Cours', 'day' => 4, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 1', 'teachers' => [1]],
            ['module' => 'Systemes d exploitation', 'type' => 'TP', 'day' => 4, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO7', 'groups' => ['G1'], 'teachers' => [4]],
            ['module' => 'Systemes d exploitation', 'type' => 'TP', 'day' => 4, 'start' => '14:30', 'end' => '16:15', 'room' => 'INFO7', 'groups' => ['G2'], 'teachers' => [4]],
            ['module' => 'Langues et communication', 'type' => 'TD', 'day' => 4, 'start' => '16:30', 'end' => '18:15', 'room' => 'Salle 101', 'teachers' => [6]],
            // Vendredi
            ['module' => 'Genie logiciel', 'type' => 'TD', 'day' => 5, 'start' => '08:30', 'end' => '10:15', 'room' => 'Salle 0-2', 'teachers' => [5]],
            ['module' => 'Projet de fin d etudes', 'type' => 'TD', 'day' => 5, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO2', 'teachers' => [0, 5]],
            ['module' => 'Entrepreneuriat et innovation digitale', 'type' => 'Cours', 'day' => 5, 'start' => '14:30', 'end' => '16:15', 'room' => 'Amphi 2', 'teachers' => [7]],
            // Samedi matin
            ['module' => 'Langues et communication', 'type' => 'Cours', 'day' => 6, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 1', 'teachers' => [6]],
            ['module' => 'Projet de fin d etudes', 'type' => 'TP', 'day' => 6, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO3', 'teachers' => [5]],
            // DS ponctuel
            ['module' => 'Algorithmique avancee', 'type' => 'DS', 'category' => TimetableSession::CATEGORY_DS, 'kind' => TimetableSession::KIND_ONE_OFF, 'event_date' => '2026-12-15', 'start' => '09:00', 'end' => '11:00', 'room' => 'Amphi 1', 'teachers' => [0]],
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function glinTaSchedule(): array
    {
        return [
            ['module' => 'Algorithmique avancee', 'type' => 'Cours/TD', 'day' => 1, 'start' => '18:30', 'end' => '21:30', 'room' => 'Salle 101', 'teachers' => [0]],
            ['module' => 'Bases de donnees', 'type' => 'Cours/TD', 'day' => 2, 'start' => '18:30', 'end' => '21:30', 'room' => 'INFO2', 'teachers' => [1]],
            // Seance partagee GLIN-TA / MCD-TA
            ['module' => 'Entrepreneuriat et innovation digitale', 'type' => 'Cours/TD', 'day' => 3, 'start' => '18:30', 'end' => '21:30', 'online' => true, 'teachers' => [7]],
            ['module' => 'Reseaux informatiques', 'type' => 'Cours/TD', 'day' => 4, 'start' => '18:30', 'end' => '21:30', 'room' => 'INFO4', 'teachers' => [2]],
            ['module' => 'Developpement web', 'type' => 'TP', 'day' => 5, 'start' => '18:30', 'end' => '21:30', 'room' => 'INFO6', 'teachers' => [3]],
            ['module' => 'Langues et communication', 'type' => 'TD', 'day' => 6, 'start' => '09:00', 'end' => '12:00', 'room' => 'Salle 101', 'teachers' => [6]],
            ['module' => 'Systemes d exploitation', 'type' => 'Cours/TD', 'day' => 6, 'start' => '14:00', 'end' => '17:00', 'room' => 'INFO3', 'teachers' => [4]],
            ['module' => 'Projet de fin d etudes', 'type' => 'TD', 'day' => 7, 'start' => '13:00', 'end' => '16:00', 'room' => 'INFO2', 'teachers' => [5]],
            ['module' => 'Bases de donnees', 'type' => 'DS', 'category' => TimetableSession::CATEGORY_DS, 'kind' => TimetableSession::KIND_ONE_OFF, 'event_date' => '2026-12-16', 'start' => '18:30', 'end' => '20:30', 'room' => 'Amphi 2', 'teachers' => [1]],
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function mcdTaSchedule(): array
    {
        return [
            ['module' => 'Marketing digital', 'type' => 'Cours/TD', 'day' => 1, 'start' => '18:30', 'end' => '21:30', 'room' => 'Salle 102', 'teachers' => [8]],
            ['module' => 'Communication digitale', 'type' => 'Cours/TD', 'day' => 2, 'start' => '18:30', 'end' => '21:30', 'room' => 'Salle 103', 'teachers' => [9]],
            ['module' => 'Entrepreneuriat et innovation digitale', 'type' => 'Cours/TD', 'day' => 3, 'start' => '18:30', 'end' => '21:30', 'online' => true, 'teachers' => [7]],
            ['module' => 'E-commerce', 'type' => 'Cours/TD', 'day' => 4, 'start' => '18:30', 'end' => '21:30', 'room' => 'Amphi 2', 'teachers' => [10]],
            ['module' => 'Analyse de donnees', 'type' => 'TP', 'day' => 5, 'start' => '18:30', 'end' => '21:30', 'room' => 'INFO7', 'teachers' => [11]],
            ['module' => 'Langues et communication', 'type' => 'TD', 'day' => 6, 'start' => '09:00', 'end' => '12:00', 'room' => 'Salle 101', 'teachers' => [6]],
            ['module' => 'Management de projet', 'type' => 'Cours/TD', 'day' => 6, 'start' => '14:00', 'end' => '17:00', 'room' => 'Salle 0-2', 'teachers' => [12]],
            ['module' => 'Marketing digital', 'type' => 'DS', 'category' => TimetableSession::CATEGORY_DS, 'kind' => TimetableSession::KIND_ONE_OFF, 'event_date' => '2026-12-17', 'start' => '18:30', 'end' => '20:30', 'room' => 'Amphi 1', 'teachers' => [8]],
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function cdl2Schedule(): array
    {
        return [
            ['module' => 'Communication institutionnelle', 'type' => 'Cours', 'day' => 1, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 2', 'teachers' => [13]],
            ['module' => 'Bases de donnees', 'type' => 'TD', 'day' => 1, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO2', 'groups' => ['G1'], 'teachers' => [1]],
            ['module' => 'Bases de donnees', 'type' => 'TD', 'day' => 1, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO3', 'groups' => ['G2'], 'teachers' => [14]],
            ['module' => 'Medias numeriques', 'type' => 'TP', 'day' => 2, 'start' => '08:30', 'end' => '10:15', 'room' => 'INFO4', 'groups' => ['G1'], 'teachers' => [15]],
            ['module' => 'Medias numeriques', 'type' => 'TP', 'day' => 2, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO4', 'groups' => ['G2'], 'teachers' => [15]],
            ['module' => 'Developpement local', 'type' => 'Cours', 'day' => 3, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 1', 'teachers' => [16]],
            ['module' => 'Langues professionnelles', 'type' => 'TD', 'day' => 3, 'start' => '14:30', 'end' => '16:15', 'room' => 'Salle 101', 'teachers' => [6]],
            ['module' => 'Atelier projet', 'type' => 'TD', 'day' => 4, 'start' => '10:30', 'end' => '12:15', 'room' => 'Salle 102', 'teachers' => [13]],
            ['module' => 'Communication institutionnelle', 'type' => 'TD', 'day' => 4, 'start' => '14:30', 'end' => '16:15', 'room' => 'Salle 103', 'groups' => ['G1'], 'teachers' => [13]],
            ['module' => 'Communication institutionnelle', 'type' => 'TD', 'day' => 4, 'start' => '16:30', 'end' => '18:15', 'room' => 'Salle 103', 'groups' => ['G2'], 'teachers' => [14]],
            ['module' => 'Developpement local', 'type' => 'TD', 'day' => 5, 'start' => '08:30', 'end' => '10:15', 'room' => 'Salle 0-2', 'teachers' => [16]],
            ['module' => 'Atelier projet', 'type' => 'TP', 'day' => 5, 'start' => '10:30', 'end' => '12:15', 'room' => 'INFO6', 'teachers' => [15]],
            ['module' => 'Langues professionnelles', 'type' => 'Cours', 'day' => 6, 'start' => '08:30', 'end' => '10:15', 'room' => 'Amphi 2', 'teachers' => [6]],
            ['module' => 'Communication institutionnelle', 'type' => 'DS', 'category' => TimetableSession::CATEGORY_DS, 'kind' => TimetableSession::KIND_ONE_OFF, 'event_date' => '2026-12-15', 'start' => '14:00', 'end' => '16:00', 'room' => 'Amphi 2', 'teachers' => [13]],
        ];
    }
}
