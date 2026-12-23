<?php

namespace Tests\Feature;

use App\Models\AnnualTrack;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentOfferingLockTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
    }

    public function test_student_can_bind_published_offering_once(): void
    {
        $student = User::factory()->create(['email' => 'lock@edu.uiz.ac.ma']);
        $student->assignRole(UserRole::STUDENT);

        $offering = collect($this->getJson('/api/public/offerings')->json('data'))
            ->firstWhere('code', 'GLIN');
        $this->assertNotNull($offering);

        $this->actingAs($student)
            ->postJson('/api/student/offering', ['offering' => $offering['id']])
            ->assertOk()
            ->assertJsonPath('data.student_offering.id', $offering['id'])
            ->assertJsonPath('data.student_offering.code', 'GLIN');

        $other = collect($this->getJson('/api/public/offerings')->json('data'))
            ->firstWhere('code', 'CDL2');

        $this->actingAs($student->fresh())
            ->postJson('/api/student/offering', ['offering' => $other['id']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('offering');

        $this->assertSame(
            AnnualTrack::query()->where('public_id', $offering['id'])->value('id'),
            $student->fresh()->annual_track_id,
        );
    }

    public function test_teacher_cannot_bind_student_offering(): void
    {
        $teacher = User::factory()->create();
        $teacher->assignRole(UserRole::TEACHER);
        $offering = $this->getJson('/api/public/offerings')->json('data.0.id');

        $this->actingAs($teacher)
            ->postJson('/api/student/offering', ['offering' => $offering])
            ->assertForbidden();
    }
}
