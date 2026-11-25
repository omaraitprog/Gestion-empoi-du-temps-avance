<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\EtudiantRequest;
use App\Http\Resources\EtudiantResource;
use App\Models\Etudiant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class EtudiantController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Etudiant::query()->with(['user', 'niveau', 'groupe'])->orderBy('id');
        if ($request->filled('niveau_id')) {
            $query->where('niveau_id', $request->integer('niveau_id'));
        }
        if ($request->filled('groupe_id')) {
            $query->where('groupe_id', $request->integer('groupe_id'));
        }
        return EtudiantResource::collection($this->paginate($query, $request));
    }

    public function store(EtudiantRequest $request): EtudiantResource
    {
        $data = $request->validated();

        $etudiant = DB::transaction(function () use ($data) {
            $user = User::query()->create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
                'role' => UserRole::Etudiant,
                'email_verified_at' => now(),
            ]);

            return Etudiant::query()->create([
                'user_id' => $user->id,
                'niveau_id' => $data['niveau_id'],
                'groupe_id' => $data['groupe_id'] ?? null,
            ]);
        });

        return new EtudiantResource($etudiant->load(['user', 'niveau', 'groupe']));
    }

    public function show(Etudiant $etudiant): EtudiantResource
    {
        return new EtudiantResource($etudiant->load(['user', 'niveau', 'groupe']));
    }

    public function update(EtudiantRequest $request, Etudiant $etudiant): EtudiantResource
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $etudiant) {
            $userData = [];
            if (isset($data['name'])) {
                $userData['name'] = $data['name'];
            }
            if (isset($data['email'])) {
                $userData['email'] = $data['email'];
            }
            if (! empty($data['password'])) {
                $userData['password'] = Hash::make($data['password']);
            }
            if ($userData !== []) {
                $etudiant->user->update($userData);
            }

            $etudiant->update([
                'niveau_id' => $data['niveau_id'] ?? $etudiant->niveau_id,
                'groupe_id' => array_key_exists('groupe_id', $data) ? $data['groupe_id'] : $etudiant->groupe_id,
            ]);
        });

        return new EtudiantResource($etudiant->fresh()->load(['user', 'niveau', 'groupe']));
    }

    public function destroy(Etudiant $etudiant): Response
    {
        DB::transaction(function () use ($etudiant) {
            $user = $etudiant->user;
            $etudiant->delete();
            $user?->delete();
        });

        return response()->noContent();
    }

    public function import(Request $request): \Illuminate\Http\JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt'],
        ]);

        $handle = fopen($request->file('file')->getRealPath(), 'r');
        $header = array_map(fn ($h) => strtolower(trim($h)), fgetcsv($handle) ?: []);
        $created = 0;
        $errors = [];
        $line = 1;

        while (($row = fgetcsv($handle)) !== false) {
            $line++;
            $data = array_combine($header, $row);
            if ($data === false) {
                $errors[] = ['line' => $line, 'message' => 'Colonnes invalides'];
                continue;
            }

            try {
                $payload = [
                    'name' => trim($data['name'] ?? $data['nom'] ?? ''),
                    'email' => trim($data['email'] ?? ''),
                    'password' => trim($data['password'] ?? 'password'),
                    'niveau_id' => (int) ($data['niveau_id'] ?? 0),
                    'groupe_id' => ($data['groupe_id'] ?? '') !== '' ? (int) $data['groupe_id'] : null,
                ];

                if ($payload['name'] === '' || $payload['email'] === '' || $payload['niveau_id'] < 1) {
                    throw new \RuntimeException('name/email/niveau_id requis');
                }

                DB::transaction(function () use ($payload) {
                    $user = User::query()->create([
                        'name' => $payload['name'],
                        'email' => $payload['email'],
                        'password' => Hash::make($payload['password']),
                        'role' => UserRole::Etudiant,
                        'email_verified_at' => now(),
                    ]);

                    Etudiant::query()->create([
                        'user_id' => $user->id,
                        'niveau_id' => $payload['niveau_id'],
                        'groupe_id' => $payload['groupe_id'],
                    ]);
                });
                $created++;
            } catch (\Throwable $e) {
                $errors[] = ['line' => $line, 'message' => $e->getMessage()];
            }
        }

        fclose($handle);

        return response()->json(['created' => $created, 'errors' => $errors]);
    }
}