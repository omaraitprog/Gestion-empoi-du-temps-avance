<?php

namespace App\Http\Controllers;

use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Module;
use App\Models\Program;
use App\Models\Room;
use App\Models\ScheduleGrid;
use App\Models\StudentGroup;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CoordinatorReferenceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $departmentIds = $request->user()->roles()
            ->where('role', 'coordinator')->whereNotNull('department_id')
            ->pluck('department_id')->unique()->values();
        abort_if($departmentIds->isEmpty(), 403, 'Aucun département n’est associé à ce compte.');

        $programs = Program::query()->whereIn('department_id', $departmentIds)->with('department:id,name')->orderBy('name')->get();
        $tracks = AnnualTrack::query()->whereIn('program_id', $programs->pluck('id'))
            ->with(['program:id,code,name,department_id', 'academicYear:id,label'])->get();
        $trackIds = $tracks->pluck('id');

        return response()->json([
            'departments' => Department::whereIn('id', $departmentIds)->orderBy('name')->get(),
            'programs' => $programs,
            'academic_years' => AcademicYear::whereHas('annualTracks', fn ($query) => $query->whereIn('annual_tracks.id', $trackIds))->orderByDesc('label')->get(),
            'annual_tracks' => $tracks,
            'groups' => StudentGroup::whereIn('annual_track_id', $trackIds)->with(['parent:id,name'])->orderBy('name')->get(),
            'modules' => Module::whereHas('annualTracks', fn ($query) => $query->whereIn('annual_tracks.id', $trackIds))
                ->with([
                    'annualTracks' => fn ($query) => $query->whereIn('annual_tracks.id', $trackIds),
                    'teachers:id,public_id,name',
                ])
                ->orderBy('title')
                ->get(),
            'staff' => User::whereHas('roles', fn ($query) => $query->whereIn('department_id', $departmentIds)->whereIn('role', ['teacher', 'coordinator']))
                ->with(['roles' => fn ($query) => $query->whereIn('department_id', $departmentIds)->whereIn('role', ['teacher', 'coordinator'])->with('department:id,name')])
                ->orderBy('name')->get()->map(fn (User $user) => $user->toAuthArray()),
            'rooms' => Room::orderBy('name')->get(),
            'schedule_grids' => ScheduleGrid::with('slots')->orderBy('regime')->get(),
        ]);
    }
}
