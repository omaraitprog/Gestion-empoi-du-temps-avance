<?php

namespace App\Providers;

use App\Scheduling\DatabaseEffectiveSessionProvider;
use App\Scheduling\EffectiveSessionProvider;
use App\Services\Student\OneTimeCodeAuthenticator;
use App\Services\Student\StudentAuthenticator;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(StudentAuthenticator::class, OneTimeCodeAuthenticator::class);
        $this->app->bind(EffectiveSessionProvider::class, DatabaseEffectiveSessionProvider::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Vite::prefetch(concurrency: 3);

        RateLimiter::for('public', function (Request $request) {
            $max = app()->environment('testing') ? 30 : 60;

            return Limit::perMinute($max)->by($request->ip());
        });

        RateLimiter::for('student-auth', function (Request $request) {
            $email = strtolower((string) $request->input('email', ''));
            $ipMax = app()->environment('testing') ? 60 : 10;
            $emailMax = app()->environment('testing') ? 30 : 5;

            return [
                Limit::perMinute($ipMax)->by($request->ip()),
                Limit::perMinute($emailMax)->by($email !== '' ? $email : $request->ip()),
            ];
        });
    }
}

