<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('annual_track_id')->constrained()->restrictOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('student_groups')->restrictOnDelete();
            $table->string('name', 80);
            $table->string('kind', 16);
            $table->unsignedInteger('size')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->index(['annual_track_id', 'parent_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_groups');
    }
};
