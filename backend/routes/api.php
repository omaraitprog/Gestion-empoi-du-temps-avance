<?php

use App\Http\Controllers\Admin\AcademicReferenceController;
use App\Http\Controllers\Admin\ModuleController;
use App\Http\Controllers\Admin\ReferenceResourcesController;
use App\Http\Controllers\Admin\RoomController;
use App\Http\Controllers\Admin\ScheduleGridController;
use App\Http\Controllers\Admin\StaffAccountController;
use App\Http\Controllers\Admin\StudentGroupController;
use App\Http\Controllers\CoordinatorReferenceController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', fn (Request $request) => $request->user()->toAuthArray());
    Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => config('app.name')]));
    Route::get('/admin/session', fn () => response()->json(['ok' => true]))->middleware('role:admin');
    Route::get('/coordinator/session', fn () => response()->json(['ok' => true]))->middleware('role:coordinator');
    Route::get('/coordinator/references', [CoordinatorReferenceController::class, 'index'])->middleware('role:coordinator');
    Route::get('/admin/references/resources', [ReferenceResourcesController::class, 'index'])->middleware('role:admin');
    Route::prefix('admin/staff')->middleware('role:admin')->controller(StaffAccountController::class)->group(function () { Route::get('/', 'index'); Route::post('/', 'store'); Route::patch('/{user}', 'update'); });
    Route::prefix('admin/references')->middleware('role:admin')->controller(AcademicReferenceController::class)->group(function () {
        Route::get('/', 'index'); Route::post('/departments', 'storeDepartment'); Route::patch('/departments/{department}', 'updateDepartment');
        Route::post('/programs', 'storeProgram'); Route::patch('/programs/{program}', 'updateProgram'); Route::post('/academic-years', 'storeAcademicYear'); Route::patch('/academic-years/{academicYear}', 'updateAcademicYear');
        Route::post('/annual-tracks', 'storeAnnualTrack'); Route::patch('/annual-tracks/{annualTrack}', 'updateAnnualTrack');
    });
    Route::prefix('admin/references')->middleware('role:admin')->controller(StudentGroupController::class)->group(function () { Route::get('/groups', 'index'); Route::post('/groups', 'store'); Route::patch('/groups/{group}', 'update'); });
    Route::prefix('admin/references')->middleware('role:admin')->controller(ModuleController::class)->group(function () { Route::get('/modules', 'index'); Route::post('/modules', 'store'); Route::patch('/modules/{module}', 'update'); });
    Route::prefix('admin/references')->middleware('role:admin')->controller(RoomController::class)->group(function () { Route::get('/rooms', 'index'); Route::post('/rooms', 'store'); Route::patch('/rooms/{room}', 'update'); });
    Route::prefix('admin/schedule-grids')->middleware('role:admin')->controller(ScheduleGridController::class)->group(function () { Route::get('/', 'index'); Route::post('/', 'store'); Route::put('/{scheduleGrid}', 'update'); });
});