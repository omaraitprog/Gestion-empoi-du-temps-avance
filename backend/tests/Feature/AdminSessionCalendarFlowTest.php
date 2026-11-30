<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\Module;
use App\Models\Room;
use App\Models\StudentGroup;
use App\Models\TimetableVersion;
use App\Models\User;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminSessionCalendarFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_session_appears_on_public_calendar_after_publish(): void
    {
        $this->seed(VisitorPublicSeeder::class);

        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $track = AnnualTrack::query()->whereHas('program', fn ($q) => $q->where('code', 'GLIN'))->firstOrFail();
        $module = Module::query()->whereHas('annualTracks', fn ($q) => $q->where('annual_tracks.id', $track->id))->firstOrFail();
        $group = StudentGroup::query()->where('annual_track_id', $track->id)->where('kind', 'promotion')->firstOrFail();
        $room = Room::query()->where('name', 'Salle 103')->first() ?? Room::query()->firstOrFail();
        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();

        $draftId = $this->actingAs($admin)->postJson('/api/versions', [
            'annual_track_id' => $track->public_id,
            'copy_published' => false,
            'reason' => 'Ajout séance calendrier',
        ])->assertCreated()->json('data.id');

        // Isolate from overlapping DS fixtures on other pilot tracks.
        TimetableVersion::query()
            ->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->where('annual_track_id', '!=', $track->id)
            ->update(['status' => TimetableVersion::STATUS_ARCHIVED]);

        $sessionId = $this->actingAs($admin)->postJson('/api/sessions', [
            'version_id' => $draftId,
            'module_id' => $module->public_id,
            'type' => 'Cours',
            'category' => 'regular',
            'kind' => 'one_off',
            'event_date' => '2026-12-03',
            'start_time' => '14:30',
            'end_time' => '16:15',
            'mode' => 'onsite',
            'room_id' => $room->public_id,
            'group_ids' => [$group->public_id],
            'teacher_ids' => [$teacher->public_id],
        ])->assertCreated()->json('data.id');

        $this->actingAs($admin)->postJson('/api/versions/'.$draftId.'/submit')->assertOk();
        $this->actingAs($admin)->postJson('/api/versions/'.$draftId.'/publish', [
            'effective_from' => '2026-12-01',
            'reason' => 'Publication pour calendrier',
        ])->assertOk()->assertJsonPath('data.status', TimetableVersion::STATUS_PUBLISHED);

        $this->getJson('/api/public/timetable?offering='.$track->public_id.'&from=2026-11-30&to=2026-12-06')
            ->assertOk()
            ->assertJsonFragment(['id' => $sessionId, 'date' => '2026-12-03']);
    }
}
