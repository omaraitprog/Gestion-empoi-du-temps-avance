<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Routes web (session cookie pour Sanctum SPA)
|--------------------------------------------------------------------------
*/

Route::get('/', function () {
    return response()->json([
        'app' => config('app.name'),
        'message' => 'API Laravel — utilisez le frontend React (port 5173).',
    ]);
});

Route::post('/login', [AuthenticatedSessionController::class, 'store'])
    ->middleware('guest')
    ->name('login');

Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])
    ->middleware('auth:sanctum')
    ->name('logout');
