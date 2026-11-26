<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\Room;
use App\Models\StudentGroup;
use Illuminate\Http\JsonResponse;

class ReferenceResourcesController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'groups' => StudentGroup::with(['annualTrack.program:id,code,name', 'parent:id,name'])->orderBy('name')->get(),
            'modules' => Module::with('annualTracks:id')->orderBy('title')->get(),
            'rooms' => Room::orderBy('name')->get(),
        ]);
    }
}
