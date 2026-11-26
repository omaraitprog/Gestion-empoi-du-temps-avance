<?php

use App\Http\Controllers\Admin\AcademicReferenceController;
use App\Http\Controllers\Admin\StaffAccountController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user()->toAuthArray();
    });

    Route::get('/health', function () {
        return response()->json([
            'status' => 'ok',
            'app' => config('app.name'),
        ]);
    });

    Route::get('/admin/session', function () {
        return response()->json(['ok' => true]);
    })->middleware('role:admin');

    Route::get('/coordinator/session', function () {
        return response()->json(['ok' => true]);
    })->middleware('role:coordinator');

    Route::prefix('admin/staff')->middleware('role:admin')->controller(StaffAccountController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store');
        Route::patch('/{user}', 'update');
    });

    Route::prefix('admin/references')->middleware('role:admin')->controller(AcademicReferenceController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/departments', 'storeDepartment');
        Route::patch('/departments/{department}', 'updateDepartment');
        Route::post('/programs', 'storeProgram');
        Route::patch('/programs/{program}', 'updateProgram');
        Route::post('/academic-years', 'storeAcademicYear');
        Route::patch('/academic-years/{academicYear}', 'updateAcademicYear');
        Route::post('/annual-tracks', 'storeAnnualTrack');
        Route::patch('/annual-tracks/{annualTrack}', 'updateAnnualTrack');
    });
});
