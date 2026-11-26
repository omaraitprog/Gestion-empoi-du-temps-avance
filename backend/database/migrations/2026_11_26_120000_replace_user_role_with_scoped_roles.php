<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Rôles conservés depuis l'ancienne colonne users.role.
     * Toute autre valeur (surveillant, directeur, vide) ne donne aucun droit.
     */
    private function mapLegacyRole(?string $role): ?string
    {
        return match ($role) {
            'admin', 'administrateur' => 'admin',
            'coordinator', 'coordinateur' => 'coordinator',
            'teacher', 'enseignant' => 'teacher',
            'student', 'etudiant' => 'student',
            default => null,
        };
    }

    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('active')->default(true)->after('password');
        });

        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->timestamps();
        });

        Schema::create('user_roles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role', 32);
            $table->foreignId('department_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['user_id', 'role', 'department_id']);
        });

        if (Schema::hasColumn('users', 'role')) {
            $now = now();

            foreach (DB::table('users')->select('id', 'role')->orderBy('id')->get() as $user) {
                $role = $this->mapLegacyRole($user->role);

                if ($role === null) {
                    continue;
                }

                DB::table('user_roles')->insert([
                    'user_id' => $user->id,
                    'role' => $role,
                    'department_id' => null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('role');
            });
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 32)->nullable()->after('email');
        });

        $roles = DB::table('user_roles')
            ->select('user_id', 'role')
            ->orderBy('id')
            ->get()
            ->unique('user_id');

        foreach ($roles as $assignment) {
            DB::table('users')->where('id', $assignment->user_id)->update([
                'role' => $assignment->role,
            ]);
        }

        Schema::dropIfExists('user_roles');
        Schema::dropIfExists('departments');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('active');
        });
    }
};
