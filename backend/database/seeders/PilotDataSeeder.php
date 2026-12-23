<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\ScheduleGrid;
use App\Models\StudentGroup;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class PilotDataSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            throw new \RuntimeException('Les données pilotes ne peuvent pas être chargées en production.');
        }
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $departments = [
            'GBI' => Department::firstOrCreate(['name' => 'Génie Bio-Industriel']),
            'GE' => Department::firstOrCreate(['name' => 'Génie Électrique']),
            'GI' => Department::firstOrCreate(['name' => 'Génie Informatique']),
            'TCC' => Department::firstOrCreate(['name' => 'Techniques de communication et de commercialisation']),
            'TM' => Department::firstOrCreate(['name' => 'Techniques de Management']),
        ];
        $year = AcademicYear::firstOrCreate(['label' => '2026-2027'], [
            'starts_on' => '2026-09-01',
            'ends_on' => '2027-07-31',
            'active' => true,
        ]);

        $definitions = [
            ['code' => 'GLIN', 'name' => 'Génie Informatique', 'department' => 'GI', 'semester' => 5, 'regime' => 'initial'],
            ['code' => 'GLIN-TA', 'name' => 'Génie Informatique — temps aménagé', 'department' => 'GI', 'semester' => 5, 'regime' => 'arranged'],
            ['code' => 'MCD-TA', 'name' => 'Management commercial et digital — temps aménagé', 'department' => 'TM', 'semester' => 5, 'regime' => 'arranged'],
            ['code' => 'CDL2', 'name' => 'Communication et développement local', 'department' => 'TCC', 'semester' => 3, 'regime' => 'initial'],
            ['code' => 'GA', 'name' => 'Génie Agroalimentaire', 'department' => 'GBI', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'GBM', 'name' => 'Génie Biomédical', 'department' => 'GBI', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'GESA', 'name' => 'Génie Électrique — Systèmes Automatisés', 'department' => 'GE', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'GEM', 'name' => 'Génie Électrique et Maintenance', 'department' => 'GE', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'CDL', 'name' => 'Conception et Développement de Logiciel', 'department' => 'GI', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'ID', 'name' => 'Ingénierie des Données', 'department' => 'GI', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'IGE', 'name' => 'Informatique et Gestion des Entreprises', 'department' => 'GI', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'SRT', 'name' => 'Systèmes, Réseaux et Télécommunications', 'department' => 'GI', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'TM', 'name' => 'Techniques de Management', 'department' => 'TM', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'EDC', 'name' => 'Entrepreneuriat Digital et Communication', 'department' => 'TCC', 'semester' => 1, 'regime' => 'initial'],
            ['code' => 'MDEU', 'name' => 'Marketing Digital et Expérience Utilisateur', 'department' => 'TCC', 'semester' => 1, 'regime' => 'initial'],
        ];

        $tracks = [];
        foreach ($definitions as $definition) {
            $program = Program::firstOrCreate(['code' => $definition['code']], [
                'department_id' => $departments[$definition['department']]->id,
                'name' => $definition['name'],
                'active' => true,
            ]);
            $track = AnnualTrack::firstOrCreate([
                'program_id' => $program->id,
                'academic_year_id' => $year->id,
                'semester' => $definition['semester'],
                'regime' => $definition['regime'],
            ], ['active' => true]);
            $tracks[$definition['code']] = $track;

            $promotion = StudentGroup::firstOrCreate([
                'annual_track_id' => $track->id,
                'parent_id' => null,
                'name' => $definition['code'],
            ], ['kind' => 'promotion', 'size' => 30, 'active' => true]);
            $section = StudentGroup::firstOrCreate([
                'annual_track_id' => $track->id,
                'parent_id' => $promotion->id,
                'name' => 'Section 1',
            ], ['kind' => 'section', 'size' => 30, 'active' => true]);
            foreach (['G1', 'G2'] as $groupName) {
                StudentGroup::firstOrCreate([
                    'annual_track_id' => $track->id,
                    'parent_id' => $section->id,
                    'name' => $groupName,
                ], ['kind' => 'td', 'size' => 15, 'active' => true]);
            }

            $moduleCatalog = match ($definition['code']) {
                'GLIN', 'GLIN-TA' => [
                    ['ALG501', 'Algorithmique avancee'],
                    ['BDD501', 'Bases de donnees'],
                    ['RES501', 'Reseaux informatiques'],
                    ['WEB501', 'Developpement web'],
                    ['SYS501', 'Systemes d exploitation'],
                    ['GL501', 'Genie logiciel'],
                    ['ENT501', 'Entrepreneuriat et innovation digitale'],
                    ['LAN501', 'Langues et communication'],
                    ['PROJ501', 'Projet de fin d etudes'],
                ],
                'MCD-TA' => [
                    ['MKT501', 'Marketing digital'],
                    ['COM501', 'Communication digitale'],
                    ['ECOM501', 'E-commerce'],
                    ['ENT501', 'Entrepreneuriat et innovation digitale'],
                    ['LAN501', 'Langues et communication'],
                    ['DATA501', 'Analyse de donnees'],
                    ['MGMT501', 'Management de projet'],
                ],
                'CDL2' => [
                    ['COM301', 'Communication institutionnelle'],
                    ['DEV301', 'Developpement local'],
                    ['MED301', 'Medias numeriques'],
                    ['LAN301', 'Langues professionnelles'],
                    ['PROJ301', 'Atelier projet'],
                    ['BDD301', 'Bases de donnees'],
                ],
                'GA' => [
                    ['CHI101', 'Chimie generale'],
                    ['BIO101', 'Biologie et microbiologie'],
                    ['TEC101', 'Technologie alimentaire'],
                    ['LAN101', 'Langues et communication'],
                ],
                'GBM' => [
                    ['ANA101', 'Anatomie et physiologie'],
                    ['ELN101', 'Electronique biomedical'],
                    ['INS101', 'Instrumentation medicale'],
                    ['LAN101', 'Langues et communication'],
                ],
                'GESA' => [
                    ['ELE101', 'Electrotechnique'],
                    ['AUT101', 'Automatismes'],
                    ['ELN101', 'Electronique'],
                    ['LAN101', 'Langues et communication'],
                ],
                'GEM' => [
                    ['ELE101', 'Electrotechnique'],
                    ['MNT101', 'Maintenance industrielle'],
                    ['AUT101', 'Automatismes'],
                    ['LAN101', 'Langues et communication'],
                ],
                'CDL' => [
                    ['ALG101', 'Algorithmique'],
                    ['DEV101', 'Developpement logiciel'],
                    ['BDD101', 'Bases de donnees'],
                    ['LAN101', 'Langues et communication'],
                ],
                'ID' => [
                    ['STA101', 'Statistique'],
                    ['BDD101', 'Bases de donnees'],
                    ['PYT101', 'Programmation data'],
                    ['LAN101', 'Langues et communication'],
                ],
                'IGE' => [
                    ['INF101', 'Informatique de gestion'],
                    ['CPT101', 'Comptabilite'],
                    ['BDD101', 'Bases de donnees'],
                    ['LAN101', 'Langues et communication'],
                ],
                'SRT' => [
                    ['RES101', 'Reseaux informatiques'],
                    ['TEL101', 'Telecommunications'],
                    ['SYS101', 'Systemes'],
                    ['LAN101', 'Langues et communication'],
                ],
                'TM' => [
                    ['MGT101', 'Management'],
                    ['CPT101', 'Comptabilite'],
                    ['DRT101', 'Droit des affaires'],
                    ['LAN101', 'Langues et communication'],
                ],
                'EDC' => [
                    ['ENT101', 'Entrepreneuriat'],
                    ['COM101', 'Communication digitale'],
                    ['MKT101', 'Marketing'],
                    ['LAN101', 'Langues et communication'],
                ],
                'MDEU' => [
                    ['MKT101', 'Marketing digital'],
                    ['UX101', 'Experience utilisateur'],
                    ['COM101', 'Communication digitale'],
                    ['LAN101', 'Langues et communication'],
                ],
                default => [
                    ['GEN101', 'Module general'],
                ],
            };

            foreach ($moduleCatalog as [$code, $title]) {
                $module = Module::firstOrCreate(
                    ['code' => $definition['code'].'-'.$code],
                    ['title' => $title, 'active' => true]
                );
                $module->annualTracks()->syncWithoutDetaching([$track->id]);
            }
        }

        foreach ([
            ['Salle 101', 'Bâtiment A', 40, 'classroom'], ['Salle 102', 'Bâtiment A', 40, 'classroom'],
            ['Salle 103', 'Bâtiment A', 36, 'classroom'], ['Salle 0-2', 'Bâtiment 0', 32, 'classroom'],
            ['Amphi 1', 'Bâtiment A', 120, 'amphi'], ['Amphi 2', 'Bâtiment A', 100, 'amphi'],
            ['INFO2', 'Bâtiment B', 30, 'computer'], ['INFO3', 'Bâtiment B', 30, 'computer'],
            ['INFO4', 'Bâtiment B', 28, 'computer'], ['INFO6', 'Bâtiment B', 24, 'computer'],
            ['INFO7', 'Bâtiment B', 24, 'computer'],
        ] as [$name, $building, $capacity, $type]) {
            Room::firstOrCreate(['name' => Room::normalizeName($name)], compact('building', 'capacity', 'type') + ['active' => true]);
        }

        $gridDefinitions = [
            'initial' => ['name' => 'Formation initiale', 'days' => [1, 2, 3, 4, 5, 6], 'times' => [['08:30', '10:15'], ['10:30', '12:15'], ['14:30', '16:15'], ['16:30', '18:15']]],
            'arranged' => ['name' => 'Temps aménagé', 'days' => [1, 2, 3, 4, 5, 6, 7], 'times' => [['09:00', '12:00'], ['14:00', '17:00'], ['18:30', '21:30']]],
        ];
        foreach ($gridDefinitions as $regime => $definition) {
            $grid = ScheduleGrid::firstOrCreate(['regime' => $regime], ['name' => $definition['name']]);
            if (! $grid->slots()->exists()) {
                foreach ($definition['days'] as $weekday) {
                    $dayTimes = $regime === 'initial' && $weekday === 6 ? array_slice($definition['times'], 0, 2) : $definition['times'];
                    foreach ($dayTimes as [$startsAt, $endsAt]) {
                        $grid->slots()->create(['weekday' => $weekday, 'starts_at' => $startsAt, 'ends_at' => $endsAt]);
                    }
                }
            }
        }

        $departmentCodes = ['GI', 'TM', 'TCC', 'GE', 'GBI'];
        foreach (range(1, 20) as $number) {
            $departmentCode = $departmentCodes[($number - 1) % count($departmentCodes)];
            $email = sprintf('enseignant%02d@uiz.ac.ma', $number);
            $user = User::firstOrCreate(['email' => $email], [
                'name' => sprintf('Enseignant pilote %02d', $number),
                'password' => Str::random(48),
                'active' => true,
            ]);
            $user->assignRole(UserRole::TEACHER, $departments[$departmentCode]->id);
        }

        $geTeachers = [
            ['email' => 'karim.bennani@uiz.ac.ma', 'name' => 'Karim Bennani'],
            ['email' => 'salma.idrissi@uiz.ac.ma', 'name' => 'Salma Idrissi'],
            ['email' => 'youssef.tazi@uiz.ac.ma', 'name' => 'Youssef Tazi'],
            ['email' => 'nadia.cherkaoui@uiz.ac.ma', 'name' => 'Nadia Cherkaoui'],
            ['email' => 'omar.fassi@uiz.ac.ma', 'name' => 'Omar Fassi'],
            ['email' => 'hanae.alaoui@uiz.ac.ma', 'name' => 'Hanae Alaoui'],
            ['email' => 'mehdi.amrani@uiz.ac.ma', 'name' => 'Mehdi Amrani'],
        ];
        foreach ($geTeachers as $definition) {
            $user = User::firstOrCreate(['email' => $definition['email']], [
                'name' => $definition['name'],
                'password' => 'password',
                'active' => true,
            ]);
            $user->assignRole(UserRole::TEACHER, $departments['GE']->id);
        }

        $moduleTeachers = [
            'GEM-ELE101' => ['karim.bennani@uiz.ac.ma', 'omar.fassi@uiz.ac.ma'],
            'GEM-MNT101' => ['youssef.tazi@uiz.ac.ma', 'hanae.alaoui@uiz.ac.ma'],
            'GEM-AUT101' => ['salma.idrissi@uiz.ac.ma', 'omar.fassi@uiz.ac.ma'],
            'GEM-LAN101' => ['nadia.cherkaoui@uiz.ac.ma', 'hanae.alaoui@uiz.ac.ma'],
            'GESA-ELE101' => ['karim.bennani@uiz.ac.ma', 'omar.fassi@uiz.ac.ma'],
            'GESA-AUT101' => ['salma.idrissi@uiz.ac.ma', 'hanae.alaoui@uiz.ac.ma'],
            'GESA-ELN101' => ['mehdi.amrani@uiz.ac.ma', 'youssef.tazi@uiz.ac.ma'],
            'GESA-LAN101' => ['nadia.cherkaoui@uiz.ac.ma', 'hanae.alaoui@uiz.ac.ma'],
        ];
        foreach ($moduleTeachers as $moduleCode => $emails) {
            $module = Module::query()->where('code', $moduleCode)->first();
            if (! $module) {
                continue;
            }
            $teacherIds = User::query()->whereIn('email', $emails)->pluck('id')->all();
            $module->teachers()->syncWithoutDetaching($teacherIds);
        }
    }
}
