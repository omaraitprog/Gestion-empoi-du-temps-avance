<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\Module;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Models\TimetableVersionTransition;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class VersionWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_copied_version_completes_cycle_and_publication_is_atomic(): void
    {
        [$admin, $coordinator, $track, $published] = $this->actorsAndPublishedTrack();
        $copy = $this->actingAs($coordinator)->postJson('/api/versions', [
            'annual_track_id' => $track->public_id,
            'copy_published' => true,
            'reason' => 'Mise à jour du planning',
        ])->assertCreated()->json('data.id');

        $draft = TimetableVersion::query()->where('public_id', $copy)->firstOrFail();
        $this->assertSame($published->sessions()->count(), $draft->sessions()->count());
        $this->assertSame($published->sessions()->count(), $draft->sessions()->pluck('public_id')->unique()->count());

        // Other pilot tracks contain intentionally overlapping DS fixtures. Isolate
        // this assertion to the old published version that the draft replaces.
        TimetableVersion::query()->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->where('id', '!=', $published->id)
            ->update(['status' => TimetableVersion::STATUS_ARCHIVED]);

        $this->actingAs($coordinator)->postJson('/api/versions/'.$copy.'/submit')->assertOk()
            ->assertJsonPath('data.status', TimetableVersion::STATUS_SUBMITTED);
        $this->actingAs($coordinator)->postJson('/api/versions/'.$copy.'/reject', ['comment' => 'Corriger le calendrier DS'])
            ->assertOk()->assertJsonPath('data.status', TimetableVersion::STATUS_DRAFT);
        $this->actingAs($coordinator)->postJson('/api/versions/'.$copy.'/submit')->assertOk();
        $this->actingAs($admin)->postJson('/api/versions/'.$copy.'/publish', [
            'effective_from' => '2027-01-15',
            'reason' => 'Version validée pour le semestre',
        ])->assertOk()->assertJsonPath('data.status', TimetableVersion::STATUS_PUBLISHED);

        $this->assertSame(TimetableVersion::STATUS_ARCHIVED, $published->fresh()->status);
        $this->assertSame(5, TimetableVersionTransition::query()->where('timetable_version_id', $draft->id)->count());
        $this->assertDatabaseHas('timetable_version_transitions', [
            'timetable_version_id' => $published->id,
            'from_status' => TimetableVersion::STATUS_PUBLISHED,
            'to_status' => TimetableVersion::STATUS_ARCHIVED,
            'actor_user_id' => $admin->id,
        ]);
        $this->assertNotNull($draft->fresh()->effective_from);
    }

    public function test_admin_can_accept_and_publish_draft_directly(): void
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $track = AnnualTrack::query()->whereHas('program', fn ($q) => $q->where('code', 'GLIN'))->with('program')->firstOrFail();
        $previous = $track->publishedVersion()->first();

        $draftId = $this->actingAs($admin)->postJson('/api/versions', [
            'annual_track_id' => $track->public_id,
            'copy_published' => false,
            'reason' => 'Brouillon solver à accepter',
        ])->assertCreated()->json('data.id');

        TimetableVersion::query()
            ->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->where('annual_track_id', '!=', $track->id)
            ->update(['status' => TimetableVersion::STATUS_ARCHIVED]);

        $module = Module::query()->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $track->id))->firstOrFail();
        $group = StudentGroup::query()->where('annual_track_id', $track->id)->where('kind', 'promotion')->firstOrFail();
        $room = Room::query()->where('name', 'Amphi 1')->firstOrFail();
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();

        $this->actingAs($admin)->postJson('/api/sessions', [
            'version_id' => $draftId,
            'module_id' => $module->public_id,
            'type' => 'Cours',
            'category' => 'regular',
            'kind' => 'one_off',
            'event_date' => '2026-12-10',
            'start_time' => '08:30',
            'end_time' => '10:15',
            'mode' => 'onsite',
            'room_id' => $room->public_id,
            'group_ids' => [$group->public_id],
            'teacher_ids' => [$teacher->public_id],
        ])->assertCreated();

        $this->actingAs($admin)->postJson('/api/versions/'.$draftId.'/publish', [
            'effective_from' => '2026-12-01',
            'reason' => 'Accepté et publié par l’admin',
        ])->assertOk()->assertJsonPath('data.status', TimetableVersion::STATUS_PUBLISHED);

        $this->assertSame(TimetableVersion::STATUS_PUBLISHED, TimetableVersion::query()->where('public_id', $draftId)->value('status'));
        if ($previous) {
            $this->assertSame(TimetableVersion::STATUS_ARCHIVED, $previous->fresh()->status);
        }
    }

    public function test_admin_can_publish_after_dropping_conflicting_sessions(): void
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $track = AnnualTrack::query()->whereHas('program', fn ($q) => $q->where('code', 'GLIN'))->firstOrFail();

        $draftId = $this->actingAs($admin)->postJson('/api/versions', [
            'annual_track_id' => $track->public_id,
            'copy_published' => false,
            'reason' => 'Brouillon avec conflit capacité',
        ])->assertCreated()->json('data.id');

        TimetableVersion::query()
            ->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->where('annual_track_id', '!=', $track->id)
            ->update(['status' => TimetableVersion::STATUS_ARCHIVED]);

        $module = Module::query()->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $track->id))->firstOrFail();
        $group = StudentGroup::query()->where('annual_track_id', $track->id)->where('kind', 'promotion')->firstOrFail();
        $group->update(['size' => 40]);
        $smallRoom = Room::query()->where('name', 'Info6')->firstOrFail();
        $okRoom = Room::query()->where('name', 'Amphi 1')->firstOrFail();
        $teacher = User::query()->where('email', 'enseignant02@uiz.ac.ma')->firstOrFail();

        $bad = $this->actingAs($admin)->postJson('/api/sessions', [
            'version_id' => $draftId,
            'module_id' => $module->public_id,
            'type' => 'TP',
            'category' => 'regular',
            'kind' => 'one_off',
            'event_date' => '2026-12-11',
            'start_time' => '08:30',
            'end_time' => '10:15',
            'mode' => 'onsite',
            'room_id' => $smallRoom->public_id,
            'group_ids' => [$group->public_id],
            'teacher_ids' => [$teacher->public_id],
        ]);
        // Bypass API capacity block if any — create via model when needed.
        if ($bad->status() >= 400) {
            $version = TimetableVersion::query()->where('public_id', $draftId)->firstOrFail();
            $badSession = $version->sessions()->create([
                'module_id' => $module->id,
                'type' => 'TP',
                'category' => 'regular',
                'kind' => 'one_off',
                'event_date' => '2026-12-11',
                'start_time' => '08:30',
                'end_time' => '10:15',
                'mode' => 'onsite',
                'room_id' => $smallRoom->id,
            ]);
            $badSession->groups()->sync([$group->id]);
            $badSession->teachers()->sync([$teacher->id]);
        }

        $this->actingAs($admin)->postJson('/api/sessions', [
            'version_id' => $draftId,
            'module_id' => $module->public_id,
            'type' => 'Cours',
            'category' => 'regular',
            'kind' => 'one_off',
            'event_date' => '2026-12-12',
            'start_time' => '10:30',
            'end_time' => '12:15',
            'mode' => 'onsite',
            'room_id' => $okRoom->public_id,
            'group_ids' => [$group->public_id],
            'teacher_ids' => [$teacher->public_id],
        ])->assertCreated();

        $this->actingAs($admin)->postJson('/api/versions/'.$draftId.'/publish', [
            'effective_from' => '2026-12-01',
            'reason' => 'Publication stricte',
        ])->assertStatus(409)->assertJsonStructure(['conflicts']);

        $this->actingAs($admin)->postJson('/api/versions/'.$draftId.'/publish', [
            'effective_from' => '2026-12-01',
            'reason' => 'Publication sans conflits',
            'drop_conflicts' => true,
        ])->assertOk()
            ->assertJsonPath('data.status', TimetableVersion::STATUS_PUBLISHED);

        $version = TimetableVersion::query()->where('public_id', $draftId)->firstOrFail();
        $this->assertSame(1, $version->sessions()->count());
        $this->assertTrue(str_contains((string) $version->reason, 'séance'));
    }

    public function test_coordinator_cannot_publish_and_conflict_blocks_submission(): void
    {
        [, $coordinator, $track] = $this->actorsAndPublishedTrack();
        $versionId = $this->actingAs($coordinator)->postJson('/api/versions', [
            'annual_track_id' => $track->public_id,
            'copy_published' => false,
        ])->assertCreated()->json('data.id');

        $group = StudentGroup::query()->where('annual_track_id', $track->id)->where('kind', 'promotion')->firstOrFail();
        $module = Module::query()->whereHas('annualTracks', fn ($query) => $query->where('annual_tracks.id', $track->id))->firstOrFail();
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();
        $room = Room::query()->where('name', 'Salle 102')->firstOrFail();
        $session = TimetableSession::query()->create([
            'timetable_version_id' => TimetableVersion::query()->where('public_id', $versionId)->value('id'),
            'module_id' => $module->id,
            'type' => 'Cours',
            'category' => TimetableSession::CATEGORY_REGULAR,
            'kind' => TimetableSession::KIND_RECURRING,
            'day_of_week' => 1,
            'start_time' => '08:30',
            'end_time' => '10:00',
            'valid_from' => '2026-09-15',
            'valid_to' => '2027-01-31',
            'mode' => TimetableSession::MODE_ONSITE,
            'room_id' => $room->id,
        ]);
        $session->groups()->sync([$group->id]);
        $session->teachers()->sync([$teacher->id]);

        $this->actingAs($coordinator)->postJson('/api/versions/'.$versionId.'/submit')
            ->assertStatus(409)->assertJsonStructure(['conflicts' => [['candidate_session_id', 'type', 'session_id']]]);
        $this->assertSame(TimetableVersion::STATUS_DRAFT, TimetableVersion::query()->where('public_id', $versionId)->value('status'));
    }

    public function test_coordinator_is_forbidden_from_publish_even_after_successful_submission(): void
    {
        [, $coordinator, $track] = $this->actorsAndPublishedTrack();
        $versionId = $this->actingAs($coordinator)->postJson('/api/versions', [
            'annual_track_id' => $track->public_id,
            'copy_published' => false,
        ])->assertCreated()->json('data.id');
        $this->actingAs($coordinator)->postJson('/api/versions/'.$versionId.'/submit')->assertOk();
        $this->actingAs($coordinator)->postJson('/api/versions/'.$versionId.'/publish', [
            'effective_from' => '2027-01-15', 'reason' => 'Essai coordinateur',
        ])->assertForbidden();
    }

    public function test_versions_can_be_listed_and_shown(): void
    {
        [$admin, $coordinator, $track, $published] = $this->actorsAndPublishedTrack();

        $this->actingAs($admin)->getJson('/api/versions?annual_track_id='.$track->public_id)
            ->assertOk()
            ->assertJsonFragment(['id' => $published->public_id, 'status' => TimetableVersion::STATUS_PUBLISHED]);

        $this->actingAs($coordinator)->getJson('/api/versions/'.$published->public_id)
            ->assertOk()
            ->assertJsonPath('data.id', $published->public_id)
            ->assertJsonStructure(['data' => ['sessions']]);
    }

    /** @return array{0: User, 1: User, 2: AnnualTrack, 3: TimetableVersion} */
    private function actorsAndPublishedTrack(): array
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $track = AnnualTrack::query()->whereHas('program', fn ($query) => $query->where('code', 'GLIN-TA'))->with('program')->firstOrFail();
        $published = $track->publishedVersion()->firstOrFail();
        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, (int) $track->program->department_id);

        return [$admin, $coordinator, $track, $published];
    }
}
