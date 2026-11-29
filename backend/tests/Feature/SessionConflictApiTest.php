<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Http\Client\Pool;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class SessionConflictApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_check_is_indicative_and_does_not_write(): void
    {
        [$admin, $version, $payload] = $this->fixture();
        $count = TimetableSession::query()->count();

        $this->actingAs($admin)->postJson('/api/sessions/check', $payload)
            ->assertOk()->assertJsonStructure(['conflicts']);

        $this->assertSame($count, TimetableSession::query()->count());
    }

    public function test_creation_succeeds_without_conflict_and_conflict_returns_409(): void
    {
        [$admin, , $payload] = $this->fixture();
        $first = $this->actingAs($admin)->postJson('/api/sessions', $payload)->assertCreated()->json('data.id');

        $this->actingAs($admin)->postJson('/api/sessions', $payload)
            ->assertStatus(409)->assertJsonStructure(['conflicts']);

        $this->assertDatabaseHas('timetable_sessions', ['public_id' => $first]);
        $this->assertDatabaseCount('timetable_sessions', 9);
    }

    public function test_check_reports_conflicts_without_saving_and_delete_succeeds(): void
    {
        [$admin, , $payload] = $this->fixture();
        $created = $this->actingAs($admin)->postJson('/api/sessions', $payload)->assertCreated()->json('data.id');
        $count = TimetableSession::query()->count();

        $this->actingAs($admin)->postJson('/api/sessions/check', $payload)
            ->assertOk()->assertJsonStructure(['conflicts' => [['type', 'message', 'period']]])
            ->assertJsonPath('conflicts.0.severity', 'error');
        $this->assertSame($count, TimetableSession::query()->count());

        $this->actingAs($admin)->deleteJson('/api/sessions/'.$created)->assertNoContent();
        $this->assertDatabaseMissing('timetable_sessions', ['public_id' => $created]);
    }

    public function test_invalid_payload_returns_422_and_student_is_forbidden(): void
    {
        [$admin, , $payload] = $this->fixture();
        $payload['end_time'] = $payload['start_time'];
        $this->actingAs($admin)->postJson('/api/sessions', $payload)->assertUnprocessable();

        $student = User::factory()->create();
        $student->assignRole(UserRole::STUDENT);
        $payload['end_time'] = '12:00';
        $this->actingAs($student)->postJson('/api/sessions', $payload)->assertForbidden();
    }

    public function test_published_version_session_cannot_be_modified_or_deleted(): void
    {
        [$admin, , $payload] = $this->fixture();
        $session = TimetableSession::query()->where('type', 'Cours')->firstOrFail();
        $this->actingAs($admin)->patchJson('/api/sessions/'.$session->public_id, $payload)->assertStatus(409);
        $this->actingAs($admin)->deleteJson('/api/sessions/'.$session->public_id)->assertStatus(409);
    }

    public function test_coordinator_gets_generic_conflict_for_another_department_session(): void
    {
        [$admin, $version, $payload, $ownerTrack, $foreignGroup] = $this->fixture(true);
        $payload['group_ids'] = [$ownerTrack->groups()->where('kind', 'promotion')->value('public_id'), $foreignGroup->public_id];
        $payload['start_time'] = '13:00';
        $payload['end_time'] = '14:30';
        $payload['room_id'] = Room::query()->where('name', 'Amphi 1')->value('public_id');
        $this->actingAs($admin)->postJson('/api/sessions', $payload)->assertCreated();

        $coordinator = User::factory()->create();
        $departmentId = $ownerTrack->program->department_id;
        $coordinator->assignRole(UserRole::COORDINATOR, $departmentId);
        $payload['group_ids'] = [$ownerTrack->groups()->where('kind', 'promotion')->value('public_id')];
        $response = $this->actingAs($coordinator)->postJson('/api/sessions/check', $payload)->assertOk();
        $this->assertContains('Ressource occupée à cette heure.', collect($response->json('conflicts'))->pluck('message')->all());
        $this->assertStringNotContainsString('Entrepreneuriat', json_encode($response->json('conflicts')));
        $generic = collect($response->json('conflicts'))->firstWhere('message', 'Ressource occupée à cette heure.');
        $this->assertNotNull($generic);
        $this->assertNull($generic['session_id']);
        $this->assertNull($generic['resource_id']);
    }

    public function test_concurrent_conflicting_creations_are_serialized_or_skipped_on_sqlite(): void
    {
        $driver = $this->app['db']->connection()->getDriverName();
        if ($driver === 'sqlite') {
            $this->markTestSkipped('Test de concurrence ignoré sur SQLite : les verrous de lignes lockForUpdate ne sont pas pris en charge. Exécuter avec MySQL ou PostgreSQL.');
        }
        if (! in_array($driver, ['mysql', 'pgsql'], true)) {
            $this->markTestSkipped('Le test de concurrence nécessite MySQL ou PostgreSQL.');
        }

        [$admin, , $payload] = $this->fixture();
        $accessToken = $admin->createToken('session-concurrency-test');
        $token = $accessToken->plainTextToken;
        // The HTTP server uses a separate database connection and must see the setup rows.
        \Illuminate\Support\Facades\DB::commit();
        $port = random_int(20000, 45000);
        $server = new Process([PHP_BINARY, 'artisan', 'serve', '--host=127.0.0.1', '--port='.$port, '--no-reload'], base_path());
        $server->setEnv(['APP_ENV' => 'testing', 'PHP_CLI_SERVER_WORKERS' => '4']);
        $server->start();

        try {
            $url = "http://127.0.0.1:{$port}";
            $ready = false;
            for ($attempt = 0; $attempt < 50; $attempt++) {
                try {
                    Http::timeout(0.2)->get($url.'/api/health');
                    $ready = true;
                    break;
                } catch (\Throwable) {
                    usleep(100_000);
                }
            }
            $this->assertTrue($ready, 'Le serveur HTTP de test doit démarrer.');

            $responses = Http::pool(fn (Pool $pool) => [
                $pool->withToken($token)->post($url.'/api/sessions', $payload),
                $pool->withToken($token)->post($url.'/api/sessions', $payload),
            ]);
            $this->assertSame([201, 409], collect($responses)->map(fn ($response) => $response->status())->sort()->values()->all());
            $this->assertDatabaseCount('timetable_sessions', 9);
        } finally {
            $server->stop();
            TimetableVersion::query()->where('public_id', $payload['version_id'])->delete();
            $accessToken->accessToken->delete();
        }
    }

    /** @return array{0: User, 1: TimetableVersion, 2: array<string, mixed>, 3?: AnnualTrack, 4?: StudentGroup} */
    private function fixture(bool $includeForeign = false): array
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $track = AnnualTrack::query()->whereHas('program', fn ($query) => $query->where('code', 'GLIN-TA'))->with('program')->firstOrFail();
        $version = TimetableVersion::query()->create([
            'annual_track_id' => $track->id, 'number' => 2, 'status' => TimetableVersion::STATUS_DRAFT,
            'effective_from' => '2026-09-15', 'created_by' => $admin->id,
        ]);
        $group = StudentGroup::query()->where('annual_track_id', $track->id)->where('kind', 'promotion')->firstOrFail();
        $module = Module::query()->whereHas('annualTracks', fn ($query) => $query->where('annual_tracks.id', $track->id))->firstOrFail();
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();
        $room = Room::query()->where('name', 'Salle 102')->firstOrFail();
        $payload = [
            'version_id' => $version->public_id, 'module_id' => $module->public_id, 'type' => 'Cours',
            'category' => TimetableSession::CATEGORY_REGULAR, 'kind' => TimetableSession::KIND_ONE_OFF,
            'event_date' => '2099-05-05', 'start_time' => '10:00', 'end_time' => '11:00',
            'mode' => TimetableSession::MODE_ONSITE, 'room_id' => $room->public_id,
            'group_ids' => [$group->public_id], 'teacher_ids' => [$teacher->public_id],
        ];
        if (! $includeForeign) return [$admin, $version, $payload];

        $foreignTrack = AnnualTrack::query()->whereHas('program', fn ($query) => $query->where('code', 'MCD-TA'))->firstOrFail();
        $foreignGroup = StudentGroup::query()->where('annual_track_id', $foreignTrack->id)->where('kind', 'promotion')->firstOrFail();

        return [$admin, $version, $payload, $track, $foreignGroup];
    }
}
