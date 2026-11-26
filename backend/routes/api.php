<?php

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
});
