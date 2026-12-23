<?php

use App\Http\Controllers\Admin\AcademicReferenceController;
use App\Http\Controllers\Admin\ModuleController;
use App\Http\Controllers\Admin\ReferenceResourcesController;
use App\Http\Controllers\Admin\RoomController;
use App\Http\Controllers\Admin\ScheduleGridController;
use App\Http\Controllers\Admin\SolverDraftController;
use App\Http\Controllers\Admin\StaffAccountController;
use App\Http\Controllers\Admin\StudentGroupController;
use App\Http\Controllers\CoordinatorReferenceController;
use App\Http\Controllers\PublicApi\AnnouncementController as PublicAnnouncementController;
use App\Http\Controllers\PublicApi\ExamPlanningController;
use App\Http\Controllers\PublicApi\FreeRoomController;
use App\Http\Controllers\PublicApi\IcalController;
use App\Http\Controllers\PublicApi\OfferingController;
use App\Http\Controllers\PublicApi\OnlineLinkController;
use App\Http\Controllers\PublicApi\PdfController;
use App\Http\Controllers\PublicApi\TimetableController as PublicTimetableController;
use App\Http\Controllers\Student\AuthController as StudentAuthController;
use App\Http\Controllers\Student\OfferingController as StudentOfferingController;
use App\Http\Controllers\Teacher\PlanningController as TeacherPlanningController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\VersionWorkflowController;
use App\Http\Controllers\AnnouncementWorkflowController;
use App\Http\Controllers\CalendarPeriodController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('public')->middleware('throttle:public')->group(function () {
    Route::get('/offerings', [OfferingController::class, 'index']);
    Route::get('/timetable', [PublicTimetableController::class, 'show']);
    Route::get('/announcements', [PublicAnnouncementController::class, 'index']);
    Route::get('/exams', [ExamPlanningController::class, 'index']);
    Route::get('/ical', [IcalController::class, 'show']);
    Route::get('/pdf/{offering}/{version}', [PdfController::class, 'download']);
});

Route::prefix('student')->middleware(['web', 'throttle:student-auth'])->group(function () {
    Route::post('/request-code', [StudentAuthController::class, 'requestCode']);
    Route::post('/verify-code', [StudentAuthController::class, 'verifyCode']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', fn (Request $request) => $request->user()->toAuthArray());
    Route::get('/health', fn () => response()->json(['status' => 'ok', 'app' => config('app.name')]));
    Route::prefix('student')->middleware('role:student')->group(function () {
        Route::get('/session', [StudentAuthController::class, 'session']);
        Route::post('/logout', [StudentAuthController::class, 'logout']);
        Route::post('/offering', [StudentOfferingController::class, 'store']);
        Route::get('/announcements/{announcement}/online-link', [OnlineLinkController::class, 'show']);
    });
    Route::get('/announcements/{announcement}/online-link', [OnlineLinkController::class, 'show'])
        ->middleware('role:student');
    Route::get('/announcements', [AnnouncementWorkflowController::class, 'index'])
        ->middleware('role:teacher,coordinator,admin');
    Route::post('/announcements', [AnnouncementWorkflowController::class, 'store'])
        ->middleware('role:teacher');
    Route::post('/announcements/{announcement}/validate', [AnnouncementWorkflowController::class, 'validateAnnouncement'])
        ->middleware('role:coordinator,admin');
    Route::post('/announcements/{announcement}/reject', [AnnouncementWorkflowController::class, 'reject'])
        ->middleware('role:coordinator,admin');
    Route::get('/teacher/planning', [TeacherPlanningController::class, 'show'])
        ->middleware('role:teacher');
    Route::prefix('sessions')->middleware('role:coordinator,admin')->controller(SessionController::class)->group(function () {
        Route::post('/check', 'check');
        Route::post('/', 'store');
        Route::patch('/{session}', 'update');
        Route::delete('/{session}', 'destroy');
    });
    Route::prefix('versions')->middleware('role:coordinator,admin')->controller(VersionWorkflowController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store');
        Route::get('/{version}', 'show');
        Route::post('/{version}/submit', 'submit');
        Route::post('/{version}/publish', 'publish');
        Route::post('/{version}/reject', 'reject');
    });
    Route::get('/rooms/free', [FreeRoomController::class, 'index'])->middleware('role:coordinator,admin');
    Route::prefix('calendar-periods')->middleware('role:coordinator,admin')->controller(CalendarPeriodController::class)->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store');
        Route::patch('/{calendarPeriod}', 'update');
        Route::delete('/{calendarPeriod}', 'destroy');
    });
    Route::prefix('teacher-unavailabilities')->group(function () {
        Route::get('/', [\App\Http\Controllers\TeacherUnavailabilityController::class, 'index'])
            ->middleware('role:teacher,coordinator,admin');
        Route::post('/', [\App\Http\Controllers\TeacherUnavailabilityController::class, 'store'])
            ->middleware('role:teacher');
        Route::put('/{teacherUnavailability}', [\App\Http\Controllers\TeacherUnavailabilityController::class, 'update'])
            ->middleware('role:teacher');
        Route::patch('/{teacherUnavailability}', [\App\Http\Controllers\TeacherUnavailabilityController::class, 'update'])
            ->middleware('role:teacher');
        Route::delete('/{teacherUnavailability}', [\App\Http\Controllers\TeacherUnavailabilityController::class, 'destroy'])
            ->middleware('role:teacher');
    });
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
    Route::post('/admin/solver/drafts', [SolverDraftController::class, 'store'])->middleware('role:admin');
});
