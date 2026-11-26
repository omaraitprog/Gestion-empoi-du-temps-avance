<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('schedule_grids', function (Blueprint $table) {
            $table->id();
            $table->string('regime', 16)->unique();
            $table->string('name', 80);
            $table->timestamps();
        });

        Schema::create('schedule_grid_slots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('schedule_grid_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('weekday');
            $table->time('starts_at');
            $table->time('ends_at');
            $table->timestamps();
            $table->index(['schedule_grid_id', 'weekday']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('schedule_grid_slots');
        Schema::dropIfExists('schedule_grids');
    }
};
