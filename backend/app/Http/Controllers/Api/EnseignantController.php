<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\EnseignantRequest;
use App\Http\Resources\EnseignantResource;
use App\Models\Enseignant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class EnseignantController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Enseignant::query()->with(['user', 'departement'])->orderBy('id');
        if ($request->filled('departement_id')) {
            $query->where('departement_id', $request->integer('departement_id'));
        }
        return EnseignantResource::collection($this->paginate($query, $request));
    }

    public function store(EnseignantRequest $request): EnseignantResource
    {
        $data = $request->validated();

        $enseignant = DB::transaction(function () use ($data) {
            $user = User::query()->create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
                'role' => UserRole::Enseignant,
                'email_verified_at' => now(),
            ]);

            return Enseignant::query()->create([
                'user_id' => $user->id,
                'departement_id' => $data['departement_id'] ?? null,
                'max_creneaux_jour' => $data['max_creneaux_jour'] ?? null,
            ]);
        });

        return new EnseignantResource($enseignant->load(['user', 'departement']));
    }

    public function show(Enseignant $enseignant): EnseignantResource
    {
        return new EnseignantResource($enseignant->load(['user', 'departement']));
    }

    public function update(EnseignantRequest $request, Enseignant $enseignant): EnseignantResource
    {
        $data = $request->validated();

        DB::transaction(function () use ($data, $enseignant) {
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
                $enseignant->user->update($userData);
            }

            $enseignant->update([
                'departement_id' => array_key_exists('departement_id', $data) ? $data['departement_id'] : $enseignant->departement_id,
                'max_creneaux_jour' => array_key_exists('max_creneaux_jour', $data) ? $data['max_creneaux_jour'] : $enseignant->max_creneaux_jour,
            ]);
        });

        return new EnseignantResource($enseignant->fresh()->load(['user', 'departement']));
    }

    public function destroy(Enseignant $enseignant): Response
    {
        DB::transaction(function () use ($enseignant) {
            $user = $enseignant->user;
            $enseignant->delete();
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
                    'departement_id' => ($data['departement_id'] ?? '') !== '' ? (int) $data['departement_id'] : null,
                    'max_creneaux_jour' => ($data['max_creneaux_jour'] ?? '') !== '' ? (int) $data['max_creneaux_jour'] : null,
                ];

                if ($payload['name'] === '' || $payload['email'] === '') {
                    throw new \RuntimeException('name/email requis');
                }

                DB::transaction(function () use ($payload) {
                    $user = User::query()->create([
                        'name' => $payload['name'],
                        'email' => $payload['email'],
                        'password' => Hash::make($payload['password']),
                        'role' => UserRole::Enseignant,
                        'email_verified_at' => now(),
                    ]);

                    Enseignant::query()->create([
                        'user_id' => $user->id,
                        'departement_id' => $payload['departement_id'],
                        'max_creneaux_jour' => $payload['max_creneaux_jour'],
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