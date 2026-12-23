<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\PilotDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PilotDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_seed_is_idempotent_and_contains_the_requested_pilot_data(): void
    {
        $this->app->detectEnvironment(fn () => 'local');
        $this->seed(PilotDataSeeder::class);
        $this->seed(PilotDataSeeder::class);

        $this->assertDatabaseCount('programs', 15);
        $this->assertDatabaseCount('rooms', 11);
        $this->assertDatabaseCount('users', 27);
        foreach ([
            'GLIN' => [5, 'initial'], 'GLIN-TA' => [5, 'arranged'],
            'MCD-TA' => [5, 'arranged'], 'CDL2' => [3, 'initial'],
            'GEM' => [1, 'initial'], 'GESA' => [1, 'initial'],
            'GA' => [1, 'initial'], 'CDL' => [1, 'initial'],
        ] as $code => [$semester, $regime]) {
            $this->assertDatabaseHas('annual_tracks', [
                'program_id' => Program::where('code', $code)->value('id'),
                'semester' => $semester, 'regime' => $regime,
            ]);
        }
        $cdlTrackId = AnnualTrack::whereHas('program', fn ($query) => $query->where('code', 'CDL2'))->value('id');
        $this->assertDatabaseHas('student_groups', ['annual_track_id' => $cdlTrackId, 'name' => 'G1', 'kind' => 'td']);
        $this->assertDatabaseHas('student_groups', ['annual_track_id' => $cdlTrackId, 'name' => 'G2', 'kind' => 'td']);
        $this->assertDatabaseHas('rooms', ['name' => 'Salle 101']);
        $this->assertDatabaseHas('rooms', ['name' => 'Info2']);
        $this->assertDatabaseHas('users', ['email' => 'enseignant20@uiz.ac.ma']);
        $this->assertDatabaseHas('programs', ['code' => 'GEM', 'name' => 'Génie Électrique et Maintenance']);
        $this->assertDatabaseHas('modules', ['code' => 'GEM-ELE101']);
        $this->assertDatabaseHas('users', ['email' => 'karim.bennani@uiz.ac.ma', 'name' => 'Karim Bennani']);
        $gemEle = \App\Models\Module::query()->where('code', 'GEM-ELE101')->firstOrFail();
        $this->assertTrue($gemEle->teachers()->where('email', 'karim.bennani@uiz.ac.ma')->exists());
        $this->assertNotSame('password', User::where('email', 'enseignant01@uiz.ac.ma')->value('password'));
    }

    public function test_seeder_refuses_production_environment(): void
    {
        $this->app->detectEnvironment(fn () => 'production');
        $this->expectException(\RuntimeException::class);
        app(PilotDataSeeder::class)->run();
    }
}
