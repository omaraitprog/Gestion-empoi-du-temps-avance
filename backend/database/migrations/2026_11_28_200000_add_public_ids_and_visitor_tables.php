<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['annual_tracks', 'student_groups', 'rooms', 'modules', 'users'] as $table) {
            Schema::table($table, function (Blueprint $blueprint) use ($table) {
                if (! Schema::hasColumn($table, 'public_id')) {
                    $blueprint->ulid('public_id')->nullable()->unique();
                }
            });
            DB::table($table)->whereNull('public_id')->orderBy('id')->chunkById(100, function ($rows) use ($table) {
                foreach ($rows as $row) {
                    DB::table($table)->where('id', $row->id)->update(['public_id' => (string) Str::ulid()]);
                }
            });
        }

        Schema::create('timetable_versions', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('annual_track_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('number');
            $table->string('status', 16)->default('draft');
            $table->date('effective_from')->nullable();
            $table->string('reason')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('pdf_path')->nullable();
            $table->timestamps();
            $table->unique(['annual_track_id', 'number']);
            $table->index(['annual_track_id', 'status']);
        });

        Schema::create('timetable_sessions', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('timetable_version_id')->constrained()->cascadeOnDelete();
            $table->foreignId('module_id')->constrained()->restrictOnDelete();
            $table->string('type', 40);
            $table->string('category', 16)->default('regular');
            $table->string('kind', 16);
            $table->unsignedTinyInteger('day_of_week')->nullable();
            $table->date('event_date')->nullable();
            $table->time('start_time');
            $table->time('end_time');
            $table->date('valid_from')->nullable();
            $table->date('valid_to')->nullable();
            $table->string('mode', 16)->default('onsite');
            $table->foreignId('room_id')->nullable()->constrained()->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['timetable_version_id', 'kind']);
        });

        Schema::create('timetable_session_group', function (Blueprint $table) {
            $table->foreignId('timetable_session_id')->constrained('timetable_sessions')->cascadeOnDelete();
            $table->foreignId('student_group_id')->constrained()->restrictOnDelete();
            $table->primary(['timetable_session_id', 'student_group_id'], 'session_group_pk');
        });

        Schema::create('timetable_session_teacher', function (Blueprint $table) {
            $table->foreignId('timetable_session_id')->constrained('timetable_sessions')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->primary(['timetable_session_id', 'user_id'], 'session_teacher_pk');
        });

        Schema::create('calendar_periods', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('type', 16);
            $table->string('label');
            $table->date('start_date');
            $table->date('end_date');
            $table->foreignId('department_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('author_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('annual_track_id')->constrained()->restrictOnDelete();
            $table->foreignId('timetable_session_id')->nullable()->constrained('timetable_sessions')->nullOnDelete();
            $table->string('type', 24);
            $table->date('occurrence_date');
            $table->time('start_time')->nullable();
            $table->time('end_time')->nullable();
            $table->foreignId('room_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->string('online_url')->nullable();
            $table->string('status', 16)->default('proposed');
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('validated_at')->nullable();
            $table->string('rejection_reason')->nullable();
            $table->timestamps();
            $table->index(['status', 'annual_track_id']);
        });

        Schema::create('student_login_codes', function (Blueprint $table) {
            $table->id();
            $table->string('email')->index();
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_login_codes');
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('calendar_periods');
        Schema::dropIfExists('timetable_session_teacher');
        Schema::dropIfExists('timetable_session_group');
        Schema::dropIfExists('timetable_sessions');
        Schema::dropIfExists('timetable_versions');

        foreach (['users', 'modules', 'rooms', 'student_groups', 'annual_tracks'] as $table) {
            Schema::table($table, function (Blueprint $blueprint) use ($table) {
                if (Schema::hasColumn($table, 'public_id')) {
                    $blueprint->dropUnique([$table === 'users' ? 'users_public_id_unique' : "{$table}_public_id_unique"]);
                    $blueprint->dropColumn('public_id');
                }
            });
        }
    }
};
