<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('creneaux', function (Blueprint $table) {
            $table->id();
            $table->unsignedTinyInteger('numero');
            $table->time('heure_debut');
            $table->time('heure_fin');
            $table->boolean('ouvert_samedi')->default(true);
            $table->timestamps();

            $table->unique('numero');
        });

        Schema::create('jours_bloques', function (Blueprint $table) {
            $table->id();
            $table->date('date')->unique();
            $table->string('motif');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jours_bloques');
        Schema::dropIfExists('creneaux');
    }
};
