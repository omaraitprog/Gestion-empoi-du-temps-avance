<?php

namespace Database\Seeders;

use App\Models\AnnualTrack;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TeacherUnavailability;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use Illuminate\Database\Seeder;
/**
 * Jeu de données local pour tester TOUS les types de conflits (US-13).
 *
 * Prérequis : DevelopmentAdminSeeder + PilotDataSeeder (+ VisitorPublicSeeder recommandé).
 *
 * Usage :
 *   php artisan db:seed --class=ConflictScenariosSeeder
 *
 * Puis se connecter en coordinateur GI ou admin, ouvrir le brouillon
 * « Scénarios de test des conflits » (GLIN) et suivre docs/CONFLICT_TESTING.md.
 */
class ConflictScenariosSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            throw new \RuntimeException('ConflictScenariosSeeder refuse la production.');
        }
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $this->call(PilotDataSeeder::class);

        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $gi = Program::query()->where('code', 'GLIN')->firstOrFail();
        $glinTrack = AnnualTrack::query()->where('program_id', $gi->id)->firstOrFail();
        $cdl = Program::query()->where('code', 'CDL2')->first();
        $cdlTrack = $cdl ? AnnualTrack::query()->where('program_id', $cdl->id)->first() : null;

        $module = Module::query()
            ->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $glinTrack->id))
            ->orderBy('title')
            ->firstOrFail();

        $promotion = StudentGroup::query()
            ->where('annual_track_id', $glinTrack->id)
            ->where('kind', 'promotion')
            ->firstOrFail();
        $section = StudentGroup::query()
            ->where('annual_track_id', $glinTrack->id)
            ->where('kind', 'section')
            ->firstOrFail();
        $g1 = StudentGroup::query()
            ->where('annual_track_id', $glinTrack->id)
            ->where('name', 'G1')
            ->firstOrFail();
        $g2 = StudentGroup::query()
            ->where('annual_track_id', $glinTrack->id)
            ->where('name', 'G2')
            ->firstOrFail();

        $groupSansEffectif = StudentGroup::query()->firstOrCreate(
            [
                'annual_track_id' => $glinTrack->id,
                'parent_id' => $section->id,
                'name' => 'Groupe sans effectif',
            ],
            [
                'kind' => 'td',
                'size' => null,
                'active' => true,
            ]
        );
        if ($groupSansEffectif->size !== null) {
            $groupSansEffectif->update(['size' => null]);
        }

        $tinyRoom = Room::query()->firstOrCreate(
            ['name' => Room::normalizeName('Salle Capacité 5')],
            [
                'building' => 'Lab conflits',
                'capacity' => 5,
                'type' => 'classroom',
                'active' => true,
            ]
        );

        $amphi = Room::query()->where('name', 'Amphi 1')->firstOrFail();
        $salle101 = Room::query()->where('name', 'Salle 101')->firstOrFail();
        $salle102 = Room::query()->where('name', 'Salle 102')->firstOrFail();
        $salle103 = Room::query()->where('name', 'Salle 103')->firstOrFail();
        $info2 = Room::query()->where('name', 'INFO2')->firstOrFail();

        $teachers = [];
        foreach ([1, 2, 3, 4, 5] as $number) {
            $email = sprintf('enseignant%02d@uiz.ac.ma', $number);
            $teacher = User::query()->where('email', $email)->firstOrFail();
            // Le cast « hashed » du modèle User hache automatiquement.
            $teacher->forceFill([
                'password' => 'password',
                'active' => true,
            ])->save();
            $teachers[$number] = $teacher;
        }

        $draftNumber = (int) TimetableVersion::query()
            ->where('annual_track_id', $glinTrack->id)
            ->max('number') + 1;

        $draft = TimetableVersion::query()->updateOrCreate(
            [
                'annual_track_id' => $glinTrack->id,
                'reason' => 'Scénarios de test des conflits',
                'status' => TimetableVersion::STATUS_DRAFT,
            ],
            [
                'number' => $draftNumber,
                'created_by' => $admin->id,
                'effective_from' => null,
            ]
        );

        // Si updateOrCreate a matché un ancien brouillon, garder un numéro unique cohérent.
        if ($draft->wasRecentlyCreated === false && $draft->number < $draftNumber) {
            $draft->update(['number' => $draftNumber]);
        }

        // Nettoyer les séances de ce brouillon pour un re-seed reproductible.
        $draft->sessions()->each(function (TimetableSession $session): void {
            $session->groups()->detach();
            $session->teachers()->detach();
            $session->delete();
        });

        /*
         |----------------------------------------------------------------------
         | Séances « occupantes » dans le brouillon GLIN
         | (le détecteur compare le candidat aux séances de la même version)
         |----------------------------------------------------------------------
         */

        // 1) ROOM — Amphi 1 lundi 10:30–12:15
        $this->makeSession($draft, $module, [
            'type' => 'Cours',
            'day_of_week' => 1,
            'start_time' => '10:30',
            'end_time' => '12:15',
            'room_id' => $amphi->id,
            'notes' => '[CONFLIT ATTENDU: room] Occupe Amphi 1 le lundi 10:30–12:15. Recréez une séance même salle / même plage.',
        ], [$g2->id], [$teachers[2]->id]);

        // 2) TEACHER — enseignant03 mardi 08:30–10:15
        $this->makeSession($draft, $module, [
            'type' => 'TD',
            'day_of_week' => 2,
            'start_time' => '08:30',
            'end_time' => '10:15',
            'room_id' => $salle102->id,
            'notes' => '[CONFLIT ATTENDU: teacher] Occupe enseignant03 le mardi 08:30–10:15. Recréez une séance avec le même enseignant / même plage.',
        ], [$g1->id], [$teachers[3]->id]);

        // 3) GROUP — Section 1 mercredi 08:30–10:15
        $this->makeSession($draft, $module, [
            'type' => 'Cours',
            'day_of_week' => 3,
            'start_time' => '08:30',
            'end_time' => '10:15',
            'room_id' => $salle103->id,
            'notes' => '[CONFLIT ATTENDU: group] Occupe Section 1 (et donc G1/G2) le mercredi 08:30–10:15. Recréez avec G1 ou G2 sur la même plage.',
        ], [$section->id], [$teachers[4]->id]);

        // 4) Séance « libre » de référence (aucune collision volontaire) — vendredi matin INFO2
        $this->makeSession($draft, $module, [
            'type' => 'TP',
            'day_of_week' => 5,
            'start_time' => '08:30',
            'end_time' => '10:15',
            'room_id' => $info2->id,
            'notes' => '[OK] Séance de référence sans conflit volontaire (vendredi 08:30 INFO2 / enseignant05 / G1).',
        ], [$g1->id], [$teachers[5]->id]);

        /*
         |----------------------------------------------------------------------
         | Indisponibilité enseignant (UNAVAILABILITY)
         |----------------------------------------------------------------------
         */
        TeacherUnavailability::query()->where('user_id', $teachers[5]->id)->delete();
        TeacherUnavailability::query()->create([
            'user_id' => $teachers[5]->id,
            'kind' => TeacherUnavailability::KIND_WEEKLY,
            'weekday' => 4,
            'date' => null,
            'start_time' => '14:30',
            'end_time' => '18:15',
            'note' => '[CONFLIT ATTENDU: unavailability] enseignant05 indisponible chaque jeudi 14:30–18:15.',
        ]);
        TeacherUnavailability::query()->create([
            'user_id' => $teachers[5]->id,
            'kind' => TeacherUnavailability::KIND_DATED,
            'weekday' => null,
            'date' => '2026-11-20',
            'start_time' => '08:30',
            'end_time' => '12:15',
            'note' => '[CONFLIT ATTENDU: unavailability] enseignant05 indisponible le 2026-11-20 08:30–12:15 (séance ponctuelle).',
        ]);

        /*
         |----------------------------------------------------------------------
         | Conflit enseignant inter-parcours (publié autre filière)
         | Les versions publiées d’un AUTRE parcours sont visibles au détecteur.
         |----------------------------------------------------------------------
         */
        if ($cdlTrack) {
            $cdlVersion = TimetableVersion::query()->firstOrCreate(
                ['annual_track_id' => $cdlTrack->id, 'number' => 1],
                [
                    'status' => TimetableVersion::STATUS_PUBLISHED,
                    'effective_from' => '2026-09-15',
                    'reason' => 'Publication initiale pilote',
                    'created_by' => $admin->id,
                ]
            );

            $cdlModule = Module::query()
                ->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $cdlTrack->id))
                ->first() ?? $module;
            $cdlGroup = StudentGroup::query()->where('annual_track_id', $cdlTrack->id)->first();

            if ($cdlGroup) {
                $existing = TimetableSession::query()
                    ->where('timetable_version_id', $cdlVersion->id)
                    ->where('notes', 'like', '%[CONFLIT ATTENDU: teacher cross-track]%')
                    ->first();

                if (! $existing) {
                    $cross = $this->makeSession($cdlVersion, $cdlModule, [
                        'type' => 'Cours',
                        'day_of_week' => 5,
                        'start_time' => '14:30',
                        'end_time' => '16:15',
                        'room_id' => $salle101->id,
                        'notes' => '[CONFLIT ATTENDU: teacher cross-track] enseignant01 occupé (CDL2 publié) vendredi 14:30–16:15. Sur le brouillon GLIN, recréez avec enseignant01 à la même plage.',
                    ], [$cdlGroup->id], [$teachers[1]->id]);
                }
            }
        }

        Module::syncTeachersFromSessions();

        $this->command?->info('ConflictScenariosSeeder OK.');
        $this->command?->table(
            ['Cas', 'Comment provocateur'],
            [
                ['room', 'Brouillon GLIN · Amphi 1 · lundi 10:30–12:15'],
                ['teacher', 'Brouillon GLIN · enseignant03 · mardi 08:30–10:15'],
                ['group', 'Brouillon GLIN · G1/G2 · mercredi 08:30–10:15'],
                ['group_hierarchy', 'Candidat : cocher Promotion + G1 ensemble'],
                ['unavailability', 'enseignant05 · jeudi 14:30–18:15 (ou ponctuel 2026-11-20)'],
                ['capacity', 'Salle Capacité 5 + G1+G2 (15+15)'],
                ['capacity_warning', 'Groupe « Groupe sans effectif » + n’importe quelle salle'],
                ['room_type', 'Type TP + Salle 101 (classroom, pas info/lab)'],
                ['teacher cross-track', 'enseignant01 · vendredi 14:30–16:15 (occupé CDL2)'],
                ['ok', 'Référence déjà dans le brouillon : vendredi 08:30 INFO2'],
            ]
        );
        $this->command?->warn('Voir docs/CONFLICT_TESTING.md pour le pas-à-pas UI.');
        $this->command?->line("Brouillon GLIN : v{$draft->number} — « {$draft->reason} » (id public {$draft->public_id})");
        $this->command?->line("Salle capacité : {$tinyRoom->name} / Groupes : {$promotion->name}, {$section->name}, {$g1->name}, {$g2->name}, {$groupSansEffectif->name}");
    }

    /**
     * @param  list<int>  $groupIds
     * @param  list<int>  $teacherIds
     * @param  array<string, mixed>  $attributes
     */
    private function makeSession(
        TimetableVersion $version,
        Module $module,
        array $attributes,
        array $groupIds,
        array $teacherIds,
    ): TimetableSession {
        $session = TimetableSession::query()->create([
            'timetable_version_id' => $version->id,
            'module_id' => $module->id,
            'category' => TimetableSession::CATEGORY_REGULAR,
            'kind' => TimetableSession::KIND_RECURRING,
            'valid_from' => '2026-09-15',
            'valid_to' => '2027-01-31',
            'mode' => TimetableSession::MODE_ONSITE,
            ...$attributes,
        ]);
        $session->groups()->sync($groupIds);
        $session->teachers()->sync($teacherIds);

        return $session;
    }
}
