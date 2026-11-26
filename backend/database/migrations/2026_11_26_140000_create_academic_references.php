<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('departments', function (Blueprint $table) {
            $table->boolean('active')->default(true);
        });

        Schema::create('programs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained()->restrictOnDelete();
            $table->string('code', 32)->unique();
            $table->string('name');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('academic_years', function (Blueprint $table) {
            $table->id();
            $table->string('label', 20)->unique();
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('annual_tracks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('program_id')->constrained()->restrictOnDelete();
            $table->foreignId('academic_year_id')->constrained()->restrictOnDelete();
            $table->unsignedTinyInteger('semester');
            $table->string('regime', 16);
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->unique(['program_id', 'academic_year_id', 'semester', 'regime'], 'annual_track_identity');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('annual_tracks');
        Schema::dropIfExists('academic_years');
        Schema::dropIfExists('programs');
        Schema::table('departments', function (Blueprint $table) {
            $table->dropColumn('active');
        });
    }
};
