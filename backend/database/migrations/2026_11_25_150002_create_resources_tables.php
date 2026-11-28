<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('salles', function (Blueprint $table) {
            $table->id();
            $table->string('nom');
            $table->string('type', 16);
            $table->unsignedInteger('capacite');
            $table->timestamps();
        });

        Schema::create('enseignants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('departement_id')->nullable()->constrained('departements')->nullOnDelete();
            $table->unsignedTinyInteger('max_creneaux_jour')->nullable();
            $table->timestamps();
        });

        Schema::create('etudiants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('niveau_id')->constrained('niveaux')->cascadeOnDelete();
            $table->foreignId('groupe_id')->nullable()->constrained('groupes')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('surveillants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->timestamps();
        });

        Schema::create('enseignant_modules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('enseignant_id')->constrained('enseignants')->cascadeOnDelete();
            $table->foreignId('module_id')->constrained('legacy_modules')->cascadeOnDelete();
            $table->string('type', 16);
            $table->foreignId('groupe_id')->nullable()->constrained('groupes')->nullOnDelete();
            $table->timestamps();

            $table->unique(['enseignant_id', 'module_id', 'type', 'groupe_id'], 'enseignant_module_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enseignant_modules');
        Schema::dropIfExists('surveillants');
        Schema::dropIfExists('etudiants');
        Schema::dropIfExists('enseignants');
        Schema::dropIfExists('salles');
    }
};
