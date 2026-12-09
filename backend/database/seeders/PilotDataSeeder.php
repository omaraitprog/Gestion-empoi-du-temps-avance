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
    }
}
