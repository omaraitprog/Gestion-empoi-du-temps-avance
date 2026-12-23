<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('module_teacher', function (Blueprint $table) {
            $table->foreignId('module_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['module_id', 'user_id']);
        });

        $pairs = DB::table('timetable_session_teacher')
            ->join('timetable_sessions', 'timetable_sessions.id', '=', 'timetable_session_teacher.timetable_session_id')
            ->select('timetable_sessions.module_id', 'timetable_session_teacher.user_id')
            ->distinct()
            ->get();

        foreach ($pairs as $pair) {
            DB::table('module_teacher')->insertOrIgnore([
                'module_id' => $pair->module_id,
                'user_id' => $pair->user_id,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('module_teacher');
    }
};
