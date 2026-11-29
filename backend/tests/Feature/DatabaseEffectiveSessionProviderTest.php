<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\TimetableSession;
use App\Models\TimetableVersion;
use App\Scheduling\CandidateSession;
use App\Scheduling\DatabaseEffectiveSessionProvider;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DatabaseEffectiveSessionProviderTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_provider_excludes_archived_versions_and_the_candidate_being_modified(): void
    {
        $candidate = TimetableSession::query()->firstOrFail();
        $candidateValue = CandidateSession::fromModel($candidate);

        $archivedTrack = AnnualTrack::query()
            ->whereHas('program', fn ($query) => $query->where('code', 'MCD-TA'))
            ->firstOrFail();
        $archivedVersion = TimetableVersion::query()
            ->where('annual_track_id', $archivedTrack->id)
            ->where('status', TimetableVersion::STATUS_PUBLISHED)
            ->firstOrFail();
        $archivedSessionIds = $archivedVersion->sessions()->pluck('public_id')->all();
        $archivedVersion->update(['status' => TimetableVersion::STATUS_ARCHIVED]);

        $provided = collect(app(DatabaseEffectiveSessionProvider::class)->sessionsFor($candidateValue));
        $providedIds = $provided->pluck('id')->all();

        self::assertNotContains($candidate->public_id, $providedIds);
        foreach ($archivedSessionIds as $archivedSessionId) {
            self::assertNotContains($archivedSessionId, $providedIds);
        }
        self::assertNotEmpty($providedIds);
    }
}
