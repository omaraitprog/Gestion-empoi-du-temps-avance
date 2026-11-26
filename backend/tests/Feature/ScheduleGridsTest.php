<?php

namespace Tests\Feature;

use App\Models\ScheduleGrid;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ScheduleGridsTest extends TestCase
{
    use RefreshDatabase;

    public function test_overlapping_slots_are_rejected_and_grid_is_readable(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole(UserRole::ADMIN);
        $payload = [
            'regime' => 'initial', 'name' => 'Initial',
            'slots' => [
                ['weekday' => 1, 'starts_at' => '08:30', 'ends_at' => '10:15'],
                ['weekday' => 1, 'starts_at' => '10:00', 'ends_at' => '12:00'],
            ],
        ];

        $this->actingAs($admin)->postJson('/api/admin/schedule-grids', $payload)
            ->assertUnprocessable()->assertJsonValidationErrors('slots');

        $grid = ScheduleGrid::create(['regime' => 'initial', 'name' => 'Initial']);
        $grid->slots()->create(['weekday' => 1, 'starts_at' => '08:30', 'ends_at' => '10:15']);
        $this->actingAs($admin)->getJson('/api/admin/schedule-grids')
            ->assertOk()->assertJsonPath('data.0.slots.0.starts_at', '08:30');
    }
}
