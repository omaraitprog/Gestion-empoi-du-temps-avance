<?php

use App\Http\Controllers\Api\AnneeUniversitaireController;
use App\Http\Controllers\Api\CreneauController;
use App\Http\Controllers\Api\DepartementController;
use App\Http\Controllers\Api\EnseignantController;
use App\Http\Controllers\Api\EnseignantModuleController;
use App\Http\Controllers\Api\EtudiantController;
use App\Http\Controllers\Api\FaculteController;
use App\Http\Controllers\Api\FiliereController;
use App\Http\Controllers\Api\GroupeController;
use App\Http\Controllers\Api\JourBloqueController;
use App\Http\Controllers\Api\ModuleChargeController;
use App\Http\Controllers\Api\ModuleController;
use App\Http\Controllers\Api\NiveauController;
use App\Http\Controllers\Api\SalleController;
use App\Http\Controllers\Api\SemestreController;
use App\Http\Controllers\Api\SurveillantController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        $user = $request->user();

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role?->value ?? $user->role,
        ];
    });

    Route::get('/health', function () {
        return response()->json([
            'status' => 'ok',
            'app' => config('app.name'),
        ]);
    });

    Route::middleware('role:admin,directeur')->group(function () {
        Route::apiResource('annees-universitaires', AnneeUniversitaireController::class)->only(['index', 'show']);
        Route::apiResource('facultes', FaculteController::class)->only(['index', 'show']);
        Route::apiResource('departements', DepartementController::class)->only(['index', 'show']);
        Route::apiResource('filieres', FiliereController::class)->only(['index', 'show']);
        Route::apiResource('niveaux', NiveauController::class)->only(['index', 'show']);
        Route::apiResource('groupes', GroupeController::class)->only(['index', 'show']);
        Route::apiResource('semestres', SemestreController::class)->only(['index', 'show']);
        Route::apiResource('modules', ModuleController::class)->only(['index', 'show']);
        Route::apiResource('module-charges', ModuleChargeController::class)->only(['index', 'show']);
        Route::apiResource('salles', SalleController::class)->only(['index', 'show']);
        Route::apiResource('enseignants', EnseignantController::class)->only(['index', 'show']);
        Route::apiResource('etudiants', EtudiantController::class)->only(['index', 'show']);
        Route::apiResource('surveillants', SurveillantController::class)->only(['index', 'show']);
        Route::apiResource('enseignant-modules', EnseignantModuleController::class)->only(['index', 'show']);
        Route::apiResource('creneaux', CreneauController::class)
            ->parameters(['creneaux' => 'creneau'])
            ->only(['index', 'show']);
        Route::apiResource('jours-bloques', JourBloqueController::class)->only(['index', 'show']);
    });

    Route::middleware('role:admin')->group(function () {
        Route::post('enseignants/import', [EnseignantController::class, 'import']);
        Route::post('etudiants/import', [EtudiantController::class, 'import']);

        Route::apiResource('annees-universitaires', AnneeUniversitaireController::class)->except(['index', 'show']);
        Route::apiResource('facultes', FaculteController::class)->except(['index', 'show']);
        Route::apiResource('departements', DepartementController::class)->except(['index', 'show']);
        Route::apiResource('filieres', FiliereController::class)->except(['index', 'show']);
        Route::apiResource('niveaux', NiveauController::class)->except(['index', 'show']);
        Route::apiResource('groupes', GroupeController::class)->except(['index', 'show']);
        Route::apiResource('semestres', SemestreController::class)->except(['index', 'show']);
        Route::apiResource('modules', ModuleController::class)->except(['index', 'show']);
        Route::apiResource('module-charges', ModuleChargeController::class)->except(['index', 'show']);
        Route::apiResource('salles', SalleController::class)->except(['index', 'show']);
        Route::apiResource('enseignants', EnseignantController::class)->except(['index', 'show']);
        Route::apiResource('etudiants', EtudiantController::class)->except(['index', 'show']);
        Route::apiResource('surveillants', SurveillantController::class)->except(['index', 'show']);
        Route::apiResource('enseignant-modules', EnseignantModuleController::class)->except(['index', 'show']);
        Route::apiResource('creneaux', CreneauController::class)
            ->parameters(['creneaux' => 'creneau'])
            ->except(['index', 'show']);
        Route::apiResource('jours-bloques', JourBloqueController::class)->except(['index', 'show']);
    });
});
