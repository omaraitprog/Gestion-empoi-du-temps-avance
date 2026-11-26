<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('modules', function (Blueprint $table) {
            $table->id();
            $table->string('code', 32)->nullable()->unique();
            $table->string('title');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('annual_track_module', function (Blueprint $table) {
            $table->foreignId('annual_track_id')->constrained()->cascadeOnDelete();
            $table->foreignId('module_id')->constrained()->cascadeOnDelete();
            $table->primary(['annual_track_id', 'module_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('annual_track_module');
        Schema::dropIfExists('modules');
    }
};
