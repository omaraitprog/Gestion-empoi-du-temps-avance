<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Api\Concerns\Paginates;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\SurveillantRequest;
use App\Http\Resources\SurveillantResource;
use App\Models\Surveillant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class SurveillantController extends Controller
{
    use Paginates;

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Surveillant::query()->with('user')->orderBy('id');
        return SurveillantResource::collection($this->paginate($query, $request));
    }

    public function store(SurveillantRequest $request): SurveillantResource
    {
        $data = $request->validated();

        $item = DB::transaction(function () use ($data) {
            $user = User::query()->create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
                'role' => UserRole::Surveillant,
                'email_verified_at' => now(),
            ]);

            return Surveillant::query()->create(['user_id' => $user->id]);
        });

        return new SurveillantResource($item->load('user'));
    }

    public function show(Surveillant $surveillant): SurveillantResource
    {
        return new SurveillantResource($surveillant->load('user'));
    }

    public function update(SurveillantRequest $request, Surveillant $surveillant): SurveillantResource
    {
        $data = $request->validated();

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
            $surveillant->user->update($userData);
        }

        return new SurveillantResource($surveillant->fresh()->load('user'));
    }

    public function destroy(Surveillant $surveillant): Response
    {
        DB::transaction(function () use ($surveillant) {
            $user = $surveillant->user;
            $surveillant->delete();
            $user?->delete();
        });

        return response()->noContent();
    }
}