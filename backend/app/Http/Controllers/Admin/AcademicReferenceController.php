<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AnnualTrack;
use App\Models\Department;
use App\Models\Program;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AcademicReferenceController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'departments' => Department::query()->orderBy('name')->get(),
            'programs' => Program::query()->with('department:id,name')->orderBy('name')->get(),
            'academic_years' => AcademicYear::query()->orderByDesc('label')->get(),
            'annual_tracks' => AnnualTrack::query()->with(['program:id,code,name,department_id', 'academicYear:id,label'])->get(),
            'regimes' => AnnualTrack::REGIMES,
        ]);
    }

    public function storeDepartment(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:255', 'unique:departments,name']]);
        $department = Department::create($data);

        return response()->json(['data' => $department], 201);
    }

    public function updateDepartment(Request $request, Department $department): JsonResponse
    {
        $department->update($request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('departments', 'name')->ignore($department->id)],
            'active' => ['sometimes', 'boolean'],
        ]));

        return response()->json(['data' => $department]);
    }

    public function storeProgram(Request $request): JsonResponse
    {
        $data = $request->validate([
            'department_id' => ['required', 'exists:departments,id'],
            'code' => ['required', 'string', 'max:32', 'unique:programs,code'],
            'name' => ['required', 'string', 'max:255'],
        ]);
        $program = Program::create($data);

        return response()->json(['data' => $program->load('department:id,name')], 201);
    }

    public function updateProgram(Request $request, Program $program): JsonResponse
    {
        $program->update($request->validate([
            'department_id' => ['sometimes', 'required', 'exists:departments,id'],
            'code' => ['sometimes', 'required', 'string', 'max:32', Rule::unique('programs', 'code')->ignore($program->id)],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'active' => ['sometimes', 'boolean'],
        ]));

        return response()->json(['data' => $program->load('department:id,name')]);
    }

    public function storeAcademicYear(Request $request): JsonResponse
    {
        $data = $request->validate([
            'label' => ['required', 'string', 'max:20', 'unique:academic_years,label'],
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date', 'after_or_equal:starts_on'],
        ]);
        $year = AcademicYear::create($data);

        return response()->json(['data' => $year], 201);
    }

    public function updateAcademicYear(Request $request, AcademicYear $academicYear): JsonResponse
    {
        $academicYear->update($request->validate([
            'label' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('academic_years', 'label')->ignore($academicYear->id)],
            'starts_on' => ['sometimes', 'nullable', 'date'],
            'ends_on' => ['sometimes', 'nullable', 'date', 'after_or_equal:starts_on'],
            'active' => ['sometimes', 'boolean'],
        ]));

        return response()->json(['data' => $academicYear]);
    }

    public function storeAnnualTrack(Request $request): JsonResponse
    {
        $data = $request->validate([
            'program_id' => ['required', 'exists:programs,id'],
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'semester' => ['required', 'integer', 'between:1,6'],
            'regime' => ['required', Rule::in(AnnualTrack::REGIMES)],
        ]);
        $this->ensureTrackIsUnique($data);
        $track = AnnualTrack::create($data);

        return response()->json(['data' => $track->load(['program:id,code,name,department_id', 'academicYear:id,label'])], 201);
    }

    public function updateAnnualTrack(Request $request, AnnualTrack $annualTrack): JsonResponse
    {
        $data = $request->validate([
            'program_id' => ['sometimes', 'required', 'exists:programs,id'],
            'academic_year_id' => ['sometimes', 'required', 'exists:academic_years,id'],
            'semester' => ['sometimes', 'required', 'integer', 'between:1,6'],
            'regime' => ['sometimes', 'required', Rule::in(AnnualTrack::REGIMES)],
            'active' => ['sometimes', 'boolean'],
        ]);

        $this->ensureTrackIsUnique([
            'program_id' => $data['program_id'] ?? $annualTrack->program_id,
            'academic_year_id' => $data['academic_year_id'] ?? $annualTrack->academic_year_id,
            'semester' => $data['semester'] ?? $annualTrack->semester,
            'regime' => $data['regime'] ?? $annualTrack->regime,
        ], $annualTrack->id);
        $annualTrack->update($data);

        return response()->json(['data' => $annualTrack->load(['program:id,code,name,department_id', 'academicYear:id,label'])]);
    }

    /** @param array{program_id:int, academic_year_id:int, semester:int, regime:string} $values */
    private function ensureTrackIsUnique(array $values, ?int $ignoreId = null): void
    {
        $exists = AnnualTrack::query()
            ->where('program_id', $values['program_id'])
            ->where('academic_year_id', $values['academic_year_id'])
            ->where('semester', $values['semester'])
            ->where('regime', $values['regime'])
            ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages(['semester' => 'Ce parcours annuel existe déjà.']);
        }
    }
}
