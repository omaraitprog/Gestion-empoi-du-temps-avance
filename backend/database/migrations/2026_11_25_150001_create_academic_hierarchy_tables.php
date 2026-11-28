<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('facultes', function (Blueprint $table) {
            $table->id();
            $table->string('nom');
            $table->timestamps();
        });

        Schema::create('departements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('faculte_id')->constrained('facultes')->cascadeOnDelete();
            $table->string('nom');
            $table->timestamps();
        });

        Schema::create('filieres', function (Blueprint $table) {
            $table->id();
            $table->foreignId('departement_id')->constrained('departements')->cascadeOnDelete();
            $table->string('nom');
            $table->timestamps();
        });

        Schema::create('niveaux', function (Blueprint $table) {
            $table->id();
            $table->foreignId('filiere_id')->constrained('filieres')->cascadeOnDelete();
            $table->string('nom');
            $table->timestamps();
        });

        Schema::create('groupes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('niveau_id')->constrained('niveaux')->cascadeOnDelete();
            $table->string('nom');
            $table->unsignedInteger('effectif')->default(0);
            $table->timestamps();
        });

        Schema::create('semestres', function (Blueprint $table) {
            $table->id();
            $table->foreignId('niveau_id')->constrained('niveaux')->cascadeOnDelete();
            $table->foreignId('annee_universitaire_id')->constrained('annees_universitaires')->cascadeOnDelete();
            $table->unsignedTinyInteger('numero');
            $table->date('date_debut');
            $table->date('date_fin');
            $table->timestamps();

            $table->unique(['niveau_id', 'annee_universitaire_id', 'numero']);
        });

        // Table legacy (Ahmed) : ne pas entrer en collision avec modules (Sprint 1).
        Schema::create('legacy_modules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('semestre_id')->constrained('semestres')->cascadeOnDelete();
            $table->string('code');
            $table->string('intitule');
            $table->timestamps();

            $table->unique(['semestre_id', 'code']);
        });

        Schema::create('module_charges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('module_id')->constrained('legacy_modules')->cascadeOnDelete();
            $table->string('type', 16);
            $table->decimal('volume_total_h', 6, 2)->default(0);
            $table->decimal('heures_par_semaine', 5, 2)->default(0);
            $table->unsignedTinyInteger('creneaux_par_semaine')->default(0);
            $table->boolean('necessite_groupes')->default(false);
            $table->timestamps();

            $table->unique(['module_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('module_charges');
        Schema::dropIfExists('legacy_modules');
        Schema::dropIfExists('semestres');
        Schema::dropIfExists('groupes');
        Schema::dropIfExists('niveaux');
        Schema::dropIfExists('filieres');
        Schema::dropIfExists('departements');
        Schema::dropIfExists('facultes');
    }
};
