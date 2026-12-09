<?php

namespace Tests\Feature;

use App\Mail\StudentLoginCodeMail;
use App\Models\Announcement;
use App\Models\StudentLoginCode;
use App\Models\User;
use App\Models\UserRole;
use Database\Seeders\VisitorPublicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class StudentAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(VisitorPublicSeeder::class);
        Mail::fake();
    }

    public function test_request_code_rejects_non_student_domain_and_hides_enumeration(): void
    {
        $this->postJson('/api/student/request-code', ['email' => 'prof@uiz.ac.ma'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        $this->postJson('/api/student/request-code', ['email' => 'nouveau@edu.uiz.ac.ma'])
            ->assertOk()
            ->assertJsonPath('message', 'Si l’adresse est valide, un code a été envoyé.');

        Mail::assertSent(StudentLoginCodeMail::class, function (StudentLoginCodeMail $mail) {
            return strlen($mail->code) === 4 && $mail->ttlMinutes === 10;
        });

        $this->assertDatabaseHas('student_login_codes', ['email' => 'nouveau@edu.uiz.ac.ma']);
        $this->assertDatabaseMissing('users', ['email' => 'nouveau@edu.uiz.ac.ma']);
    }

    public function test_expired_code_and_max_attempts_and_reuse_are_rejected(): void
    {
        $email = 'bob@edu.uiz.ac.ma';
        $this->postJson('/api/student/request-code', ['email' => $email])->assertOk();
        $record = StudentLoginCode::query()->where('email', $email)->latest('id')->firstOrFail();
        $record->update(['code_hash' => Hash::make('1112')]);

        $record->update(['expires_at' => now()->subMinute()]);
        $this->postJson('/api/student/verify-code', ['email' => $email, 'code' => '1112'])
            ->assertUnprocessable();

        $this->postJson('/api/student/request-code', ['email' => $email])->assertOk();
        $fresh = StudentLoginCode::query()->where('email', $email)->whereNull('consumed_at')->latest('id')->firstOrFail();
        $fresh->update(['code_hash' => Hash::make('3334'), 'attempts' => 5]);
        $this->postJson('/api/student/verify-code', ['email' => $email, 'code' => '3334'])
            ->assertUnprocessable();

        $this->postJson('/api/student/request-code', ['email' => $email])->assertOk();
        $usable = StudentLoginCode::query()->where('email', $email)->whereNull('consumed_at')->latest('id')->firstOrFail();
        $usable->update(['code_hash' => Hash::make('5556')]);

        $verify = $this->postJson('/api/student/verify-code', ['email' => $email, 'code' => '5556'])
            ->assertOk()
            ->assertJsonStructure(['token', 'data' => ['id', 'email', 'roles']]);

        $user = User::query()->where('email', $email)->firstOrFail();
        $this->assertTrue($user->hasRole(UserRole::STUDENT));
        $this->assertNotNull($usable->fresh()->consumed_at);
        $this->assertFalse(Hash::check('password', $user->password));

        $this->postJson('/api/student/verify-code', ['email' => $email, 'code' => '5556'])
            ->assertUnprocessable();

        $this->withToken($verify->json('token'))
            ->getJson('/api/student/session')
            ->assertOk()
            ->assertJsonPath('data.email', $email);
    }

    public function test_inactive_student_cannot_verify_and_logout_revokes_token(): void
    {
        $email = 'inactive@edu.uiz.ac.ma';
        $user = User::factory()->create([
            'email' => $email,
            'active' => false,
            'password' => Hash::make('random-school-never'),
        ]);
        $user->assignRole(UserRole::STUDENT);

        $this->postJson('/api/student/request-code', ['email' => $email])->assertOk();
        $record = StudentLoginCode::query()->where('email', $email)->latest('id')->firstOrFail();
        $record->update(['code_hash' => Hash::make('7778')]);

        $this->postJson('/api/student/verify-code', ['email' => $email, 'code' => '7778'])
            ->assertUnprocessable();

        $active = User::factory()->create([
            'email' => 'actif@edu.uiz.ac.ma',
            'active' => true,
            'password' => Hash::make(str()->random(40)),
        ]);
        $active->assignRole(UserRole::STUDENT);

        $this->postJson('/api/student/request-code', ['email' => $active->email])->assertOk();
        $code = StudentLoginCode::query()->where('email', $active->email)->latest('id')->firstOrFail();
        $code->update(['code_hash' => Hash::make('9990')]);

        $token = $this->postJson('/api/student/verify-code', ['email' => $active->email, 'code' => '9990'])
            ->assertOk()
            ->json('token');

        $this->withToken($token)->getJson('/api/student/session')->assertOk();
        $this->withToken($token)->postJson('/api/student/logout')->assertOk();
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->flushSession();
        $this->app['auth']->forgetGuards();

        $this->getJson('/api/student/session', [
            'Authorization' => 'Bearer '.$token,
        ])->assertUnauthorized();
    }

    public function test_student_online_link_routes_and_public_hides_url(): void
    {
        $announcement = Announcement::query()->where('type', 'online')->where('status', 'validated')->firstOrFail();

        $this->getJson('/api/public/announcements')
            ->assertOk()
            ->assertJsonMissingPath('data.0.online_url');

        $this->getJson('/api/announcements/'.$announcement->public_id.'/online-link')
            ->assertUnauthorized();

        $student = User::factory()->create(['email' => 'lien@edu.uiz.ac.ma', 'active' => true]);
        $student->assignRole(UserRole::STUDENT);

        $this->actingAs($student)
            ->getJson('/api/student/announcements/'.$announcement->public_id.'/online-link')
            ->assertOk()
            ->assertJsonPath('online_url', 'https://meet.example.edu/glin-demo')
            ->assertJsonMissingPath('group');

        $teacher = User::query()->where('email', 'enseignant01@uiz.ac.ma')->firstOrFail();
        $this->actingAs($teacher)
            ->getJson('/api/student/announcements/'.$announcement->public_id.'/online-link')
            ->assertForbidden();
    }
}
