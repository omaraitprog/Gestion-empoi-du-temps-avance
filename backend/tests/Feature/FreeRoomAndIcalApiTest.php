<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FreeRoomAndIcalApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_free_rooms_lists_available_and_occupied(): void
    {
        $offering = collect($this->getJson('/api/public/offerings')->json('data'))
            ->firstWhere('code', 'GLIN');
        $this->assertNotNull($offering);

        $week = $this->getJson('/api/public/timetable?offering='.$offering['id'].'&from=2026-11-30&to=2026-12-06')
            ->assertOk()
            ->json();
        $onsite = collect($week['occurrences'])->first(fn ($o) => ! empty($o['room']));
        $this->assertNotNull($onsite);

        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $response = $this->actingAs($admin)->getJson(sprintf(
            '/api/rooms/free?date=%s&start=%s&end=%s',
            $onsite['date'],
            $onsite['start'],
            $onsite['end'],
        ))->assertOk();

        $freeIds = collect($response->json('free'))->pluck('id');
        $occupiedIds = collect($response->json('occupied'))->pluck('id');
        $this->assertTrue($occupiedIds->contains($onsite['room']['id']));
        $this->assertFalse($freeIds->contains($onsite['room']['id']));
        $this->assertNotEmpty($response->json('free'));
    }

    public function test_free_rooms_rejects_inverted_interval(): void
    {
        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $this->actingAs($admin)
            ->getJson('/api/rooms/free?date=2026-12-01&start=10:15&end=08:30')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('end');
    }

    public function test_free_rooms_are_hidden_from_the_public_and_teachers(): void
    {
        $this->getJson('/api/public/rooms/free?date=2026-12-01&start=08:30&end=10:15')
            ->assertNotFound();

        $this->getJson('/api/rooms/free?date=2026-12-01&start=08:30&end=10:15')
            ->assertUnauthorized();

        $teacher = User::factory()->create();
        $teacher->assignRole(UserRole::TEACHER);

        $this->actingAs($teacher)
            ->getJson('/api/rooms/free?date=2026-12-01&start=08:30&end=10:15')
            ->assertForbidden();

        $coordinator = User::factory()->create();
        $coordinator->assignRole(UserRole::COORDINATOR, 1);
        $this->actingAs($coordinator)
            ->getJson('/api/rooms/free?date=2026-12-01&start=08:30&end=10:15')
            ->assertOk();
    }

    public function test_free_rooms_can_filter_by_capacity_and_type(): void
    {
        $room = Room::query()->where('active', true)->orderByDesc('capacity')->firstOrFail();

        $admin = User::query()->where('email', 'admin@univ.local')->firstOrFail();
        $response = $this->actingAs($admin)->getJson(sprintf(
            '/api/rooms/free?date=2026-12-01&start=08:30&end=10:15&min_capacity=%d&type=%s',
            (int) $room->capacity,
            $room->type,
        ))->assertOk();

        foreach ($response->json('free') as $item) {
            $this->assertGreaterThanOrEqual((int) $room->capacity, (int) $item['capacity']);
            $this->assertSame($room->type, $item['type']);
        }
        foreach ($response->json('occupied') as $item) {
            $this->assertGreaterThanOrEqual((int) $room->capacity, (int) $item['capacity']);
            $this->assertSame($room->type, $item['type']);
        }
    }

    public function test_ical_feed_returns_calendar_for_offering(): void
    {
        $offering = collect($this->getJson('/api/public/offerings')->json('data'))
            ->firstWhere('code', 'GLIN');

        $response = $this->get('/api/public/ical?offering='.$offering['id'].'&from=2026-11-30&to=2026-12-06')
            ->assertOk();

        $this->assertStringContainsString('text/calendar', (string) $response->headers->get('Content-Type'));
        $body = $response->getContent();
        $this->assertStringContainsString('BEGIN:VCALENDAR', $body);
        $this->assertStringContainsString('BEGIN:VEVENT', $body);
        $this->assertStringContainsString('END:VCALENDAR', $body);
        $this->assertStringContainsString('EST Agadir', $body);
    }

    public function test_ical_rejects_period_longer_than_31_days(): void
    {
        $offering = $this->getJson('/api/public/offerings')->json('data.0.id');

        $this->getJson('/api/public/ical?offering='.$offering.'&from=2026-11-01&to=2026-12-10')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('to');
    }
}
