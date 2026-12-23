<?php

namespace Tests\Unit;

use App\Models\CalendarPeriod;
use App\Models\TeacherUnavailability;
use App\Models\TimetableSession;
use App\Scheduling\CalendarSuspensionPeriod;
use App\Scheduling\CandidateGroup;
use App\Scheduling\CandidateRoom;
use App\Scheduling\CandidateSession;
use App\Scheduling\Conflict;
use App\Scheduling\ConflictDetector;
use App\Scheduling\EffectiveSessionProvider;
use App\Scheduling\TeacherUnavailabilitySlot;
use PHPUnit\Framework\TestCase;

class ConflictDetectorTest extends TestCase
{
    public function test_it_detects_a_partial_room_overlap_and_reports_the_intersection(): void
    {
        $candidate = $this->session(['startTime' => '09:00', 'endTime' => '10:15']);
        $existing = $this->session([
            'id' => 'existing', 'startTime' => '10:00', 'endTime' => '11:00',
            'teacherIds' => ['other-teacher'], 'groups' => [$this->group('other-group')],
        ]);

        $conflict = $this->detect($candidate, [$existing])[0];

        self::assertSame(ConflictDetector::ROOM, $conflict->type);
        self::assertSame('room-1', $conflict->resourceId);
        self::assertSame('existing', $conflict->conflictingSessionId);
        self::assertSame('10:00', $conflict->period['start_time']);
        self::assertSame('10:15', $conflict->period['end_time']);
        self::assertStringContainsString('salle', $conflict->message);
    }

    public function test_touching_time_ranges_do_not_overlap(): void
    {
        $candidate = $this->session(['endTime' => '10:00']);
        $existing = $this->session(['id' => 'existing', 'startTime' => '10:00', 'teacherIds' => [], 'groups' => []]);

        self::assertSame([], $this->detect($candidate, [$existing]));
    }

    public function test_different_weekdays_do_not_conflict(): void
    {
        $candidate = $this->session(['dayOfWeek' => 1]);
        $existing = $this->session(['id' => 'existing', 'dayOfWeek' => 2, 'teacherIds' => [], 'groups' => []]);

        self::assertSame([], $this->detect($candidate, [$existing]));
    }

    public function test_disjoint_recurrence_validity_ranges_do_not_conflict(): void
    {
        $candidate = $this->session(['validTo' => '2026-12-31']);
        $existing = $this->session([
            'id' => 'existing', 'validFrom' => '2027-01-01', 'validTo' => '2027-06-30',
            'teacherIds' => [], 'groups' => [],
        ]);

        self::assertSame([], $this->detect($candidate, [$existing]));
    }

    public function test_the_same_teacher_conflicts_across_different_departments(): void
    {
        $candidate = $this->session(['groups' => [$this->group('g1', departmentId: 1)], 'teacherIds' => ['shared-teacher']]);
        $existing = $this->session([
            'id' => 'existing', 'groups' => [$this->group('g2', departmentId: 2)],
            'teacherIds' => ['shared-teacher'], 'room' => $this->room('room-2'),
        ]);

        $conflicts = $this->detect($candidate, [$existing]);

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::TEACHER, $conflicts[0]->type);
        self::assertSame('shared-teacher', $conflicts[0]->resourceId);
    }

    public function test_only_the_common_teacher_is_reported(): void
    {
        $candidate = $this->session(['teacherIds' => ['teacher-1', 'teacher-2']]);
        $existing = $this->session([
            'id' => 'existing', 'teacherIds' => ['teacher-2'],
            'groups' => [$this->group('other-group')], 'room' => $this->room('other-room'),
        ]);

        $conflicts = $this->detect($candidate, [$existing]);

        self::assertCount(1, $conflicts);
        self::assertSame('teacher-2', $conflicts[0]->resourceId);
    }

    public function test_parent_group_conflicts_with_its_child(): void
    {
        $parent = $this->group('promotion');
        $child = $this->group('section', parentId: 'promotion', ancestorIds: ['promotion']);

        $conflicts = $this->detect(
            $this->session(['groups' => [$parent], 'teacherIds' => []]),
            [$this->session(['id' => 'existing', 'groups' => [$child], 'teacherIds' => [], 'room' => $this->room('room-2')])],
        );

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::GROUP, $conflicts[0]->type);
    }

    public function test_child_group_conflicts_with_its_parent(): void
    {
        $parent = $this->group('promotion');
        $child = $this->group('section', parentId: 'promotion', ancestorIds: ['promotion']);

        $conflicts = $this->detect(
            $this->session(['groups' => [$child], 'teacherIds' => []]),
            [$this->session(['id' => 'existing', 'groups' => [$parent], 'teacherIds' => [], 'room' => $this->room('room-2')])],
        );

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::GROUP, $conflicts[0]->type);
    }

    public function test_sibling_groups_do_not_conflict(): void
    {
        $candidate = $this->session(['groups' => [$this->group('G1', parentId: 'section', ancestorIds: ['section', 'promotion'])], 'teacherIds' => []]);
        $existing = $this->session([
            'id' => 'existing', 'groups' => [$this->group('G2', parentId: 'section', ancestorIds: ['section', 'promotion'])],
            'teacherIds' => [], 'room' => $this->room('room-2'),
        ]);

        self::assertSame([], $this->detect($candidate, [$existing]));
    }

    public function test_online_sessions_ignore_rooms_but_still_conflict_on_teacher(): void
    {
        $candidate = $this->session(['mode' => 'online', 'teacherIds' => ['teacher-1']]);
        $existing = $this->session([
            'id' => 'existing', 'teacherIds' => ['teacher-1'], 'groups' => [$this->group('other-group')],
        ]);

        $conflicts = $this->detect($candidate, [$existing]);

        self::assertSame([ConflictDetector::TEACHER], array_map(fn (Conflict $conflict) => $conflict->type, $conflicts));
    }

    public function test_a_shared_session_is_not_compared_with_itself(): void
    {
        $shared = $this->session([
            'id' => 'shared-session',
            'groups' => [
                $this->group('glin-group'),
                $this->group('mcd-group', trackId: 'mcd-track', departmentId: 2),
            ],
            'teacherIds' => ['shared-teacher'],
        ]);

        self::assertSame([], $this->detect($shared, [$shared]));
    }

    public function test_dated_teacher_unavailability_is_detected(): void
    {
        $candidate = $this->session([
            'kind' => TimetableSession::KIND_ONE_OFF,
            'eventDate' => '2026-10-05', // Monday
            'dayOfWeek' => null,
            'validFrom' => null,
            'validTo' => null,
        ]);

        $conflicts = $this->detect($candidate, [], [new TeacherUnavailabilitySlot(
            'unavailable-1', 'teacher-1', TeacherUnavailability::KIND_DATED, null, '2026-10-05', '09:30', '10:30'
        )]);

        self::assertSame([ConflictDetector::UNAVAILABILITY], array_map(fn (Conflict $conflict) => $conflict->type, $conflicts));
        self::assertSame('2026-10-05', $conflicts[0]->period['date']);
    }

    public function test_weekly_teacher_unavailability_is_detected_for_recurring_session(): void
    {
        $candidate = $this->session(['dayOfWeek' => 1]);
        $conflicts = $this->detect($candidate, [], [new TeacherUnavailabilitySlot(
            'unavailable-weekly', 'teacher-1', TeacherUnavailability::KIND_WEEKLY, 1, null, '09:30', '10:30'
        )]);

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::UNAVAILABILITY, $conflicts[0]->type);
        self::assertSame(1, $conflicts[0]->period['weekday']);
    }

    public function test_weekly_unavailability_does_not_conflict_when_all_occurrences_are_suspended(): void
    {
        $candidate = $this->session(['dayOfWeek' => 1]);
        $slot = new TeacherUnavailabilitySlot(
            'unavailable-weekly', 'teacher-1', TeacherUnavailability::KIND_WEEKLY, 1, null, '09:30', '10:30'
        );
        $ds = new CalendarSuspensionPeriod('ds-all-term', CalendarPeriod::TYPE_DS, '2026-09-01', '2027-06-30', 1);

        self::assertSame([], $this->detect($candidate, [], [$slot], [$ds]));
    }

    public function test_a_ds_period_in_another_department_does_not_suspend_this_course(): void
    {
        $candidate = $this->session([
            'groups' => [$this->group('department-one', departmentId: 1)],
            'teacherIds' => ['teacher-1'],
        ]);
        $existing = $this->session([
            'id' => 'same-teacher-other-track',
            'groups' => [$this->group('department-one-other-group', departmentId: 1)],
            'teacherIds' => ['teacher-1'],
            'room' => $this->room('different-room'),
        ]);
        $otherDepartmentDs = new CalendarSuspensionPeriod('ds-department-two', CalendarPeriod::TYPE_DS, '2026-09-01', '2027-06-30', 2);

        $conflicts = $this->detect($candidate, [$existing], [], [$otherDepartmentDs]);

        self::assertSame([ConflictDetector::TEACHER], array_map(fn (Conflict $conflict) => $conflict->type, $conflicts));
    }

    public function test_insufficient_room_capacity_is_reported(): void
    {
        $candidate = $this->session([
            'groups' => [$this->group('g1', size: 20), $this->group('g2', size: 15)],
            'room' => new CandidateRoom('room-1', 30, 'classroom', 'Salle 102'),
            'teacherIds' => [],
        ]);

        $conflicts = $this->detect($candidate);

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::CAPACITY, $conflicts[0]->type);
        self::assertStringContainsString('35', $conflicts[0]->message);
    }

    public function test_unknown_group_size_is_a_warning_and_capacity_is_not_guessed(): void
    {
        $candidate = $this->session([
            'groups' => [$this->group('g1', size: null)],
            'room' => new CandidateRoom('room-1', 1, 'classroom', 'Salle 102'),
            'teacherIds' => [],
        ]);

        $conflicts = $this->detect($candidate);

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::CAPACITY_WARNING, $conflicts[0]->type);
        self::assertSame(Conflict::SEVERITY_WARNING, $conflicts[0]->severity);
    }

    public function test_tp_requires_a_computer_room_or_lab(): void
    {
        $candidate = $this->session([
            'type' => 'Cours/TP',
            'groups' => [],
            'teacherIds' => [],
            'room' => new CandidateRoom('room-1', 40, 'classroom', 'Salle 102'),
        ]);

        $conflicts = $this->detect($candidate);

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::ROOM_TYPE, $conflicts[0]->type);
    }

    public function test_regular_course_is_suspended_during_a_department_ds_period(): void
    {
        $candidate = $this->session([
            'kind' => TimetableSession::KIND_ONE_OFF,
            'category' => TimetableSession::CATEGORY_DS,
            'dayOfWeek' => null,
            'eventDate' => '2026-12-15', // Tuesday
            'validFrom' => null,
            'validTo' => null,
            'groups' => [$this->group('ds-group', departmentId: 1)],
            'teacherIds' => [],
            'room' => $this->room('ds-room'),
        ]);
        $regular = $this->session([
            'id' => 'regular-course',
            'dayOfWeek' => 2,
            'groups' => [$this->group('course-group', departmentId: 1)],
            'teacherIds' => [],
            'room' => $this->room('course-room'),
        ]);
        $ds = new CalendarSuspensionPeriod('ds-1', CalendarPeriod::TYPE_DS, '2026-12-14', '2026-12-20', 1);

        self::assertSame([], $this->detect($candidate, [$regular], [], [$ds]));
    }

    public function test_regular_one_off_session_conflicts_with_a_recurring_course_outside_ds(): void
    {
        $candidate = $this->session([
            'kind' => TimetableSession::KIND_ONE_OFF,
            'dayOfWeek' => null,
            'eventDate' => '2026-12-01', // Tuesday
            'validFrom' => null,
            'validTo' => null,
            'groups' => [],
            'teacherIds' => ['teacher-1'],
            'room' => null,
            'mode' => 'online',
        ]);
        $recurring = $this->session(['id' => 'recurring', 'dayOfWeek' => 2, 'groups' => [], 'room' => null]);

        $conflicts = $this->detect($candidate, [$recurring]);

        self::assertSame([ConflictDetector::TEACHER], array_map(fn (Conflict $conflict) => $conflict->type, $conflicts));
        self::assertSame('2026-12-01', $conflicts[0]->period['date']);
    }

    public function test_overlapping_real_hours_conflict_even_when_the_schedule_grids_differ(): void
    {
        $candidate = $this->session(['startTime' => '13:00', 'endTime' => '16:00']);
        $existing = $this->session([
            'id' => 'arranged', 'startTime' => '14:00', 'endTime' => '17:00',
            'groups' => [], 'teacherIds' => [],
        ]);

        $conflicts = $this->detect($candidate, [$existing]);

        self::assertSame([ConflictDetector::ROOM], array_map(fn (Conflict $conflict) => $conflict->type, $conflicts));
        self::assertSame('14:00', $conflicts[0]->period['start_time']);
        self::assertSame('16:00', $conflicts[0]->period['end_time']);
    }

    public function test_two_punctual_sessions_on_the_same_date_conflict(): void
    {
        $candidate = $this->session([
            'kind' => TimetableSession::KIND_ONE_OFF,
            'dayOfWeek' => null,
            'eventDate' => '2026-12-01',
            'validFrom' => null,
            'validTo' => null,
            'teacherIds' => ['teacher-1'],
            'room' => null,
            'mode' => 'online',
        ]);
        $existing = $this->session([
            'id' => 'one-off', 'kind' => TimetableSession::KIND_ONE_OFF,
            'dayOfWeek' => null, 'eventDate' => '2026-12-01', 'validFrom' => null, 'validTo' => null,
            'teacherIds' => ['teacher-1'], 'groups' => [], 'room' => null, 'mode' => 'online',
        ]);

        self::assertSame([ConflictDetector::TEACHER], array_map(fn (Conflict $conflict) => $conflict->type, $this->detect($candidate, [$existing])));
    }

    public function test_parent_and_descendant_cannot_both_be_selected_for_the_candidate(): void
    {
        $candidate = $this->session([
            'groups' => [
                $this->group('promotion'),
                $this->group('G1', parentId: 'section', ancestorIds: ['section', 'promotion']),
            ],
            'teacherIds' => [],
        ]);

        $conflicts = $this->detect($candidate);

        self::assertCount(1, $conflicts);
        self::assertSame(ConflictDetector::GROUP_HIERARCHY, $conflicts[0]->type);
        self::assertNull($conflicts[0]->conflictingSessionId);
        self::assertStringContainsString('promotion', $conflicts[0]->message);
        self::assertStringContainsString('G1', $conflicts[0]->message);
        self::assertStringContainsString('déjà inclus', $conflicts[0]->message);
        self::assertSame([], $conflicts[0]->period);
    }

    /** @param array<string, mixed> $overrides */
    private function session(array $overrides = []): CandidateSession
    {
        $data = array_replace([
            'id' => null,
            'kind' => TimetableSession::KIND_RECURRING,
            'category' => TimetableSession::CATEGORY_REGULAR,
            'dayOfWeek' => 1,
            'eventDate' => null,
            'validFrom' => '2026-09-01',
            'validTo' => '2027-06-30',
            'startTime' => '09:00',
            'endTime' => '10:00',
            'mode' => TimetableSession::MODE_ONSITE,
            'groups' => [$this->group('group-1', departmentId: 1)],
            'teacherIds' => ['teacher-1'],
            'room' => $this->room('room-1'),
            'type' => 'Cours',
            'ownerTrackId' => 'track-1',
            'ownerDepartmentId' => 1,
        ], $overrides);

        return new CandidateSession(
            id: $data['id'],
            kind: $data['kind'],
            category: $data['category'],
            dayOfWeek: $data['dayOfWeek'],
            eventDate: $data['eventDate'],
            validFrom: $data['validFrom'],
            validTo: $data['validTo'],
            startTime: $data['startTime'],
            endTime: $data['endTime'],
            mode: $data['mode'],
            groups: $data['groups'],
            teacherIds: $data['teacherIds'],
            room: $data['room'],
            type: $data['type'],
            ownerTrackId: $data['ownerTrackId'],
            ownerDepartmentId: $data['ownerDepartmentId'],
        );
    }

    /** @param list<CandidateSession> $sessions
     *  @param list<TeacherUnavailabilitySlot> $unavailabilities
     *  @param list<CalendarSuspensionPeriod> $periods
     *  @return list<Conflict>
     */
    private function detect(CandidateSession $candidate, array $sessions = [], array $unavailabilities = [], array $periods = []): array
    {
        return (new ConflictDetector(new ArrayEffectiveSessionProvider($sessions, $unavailabilities, $periods)))->detect($candidate);
    }

    /** @param list<int|string> $ancestorIds */
    private function group(
        string $id,
        ?string $parentId = null,
        ?int $size = 15,
        ?int $departmentId = 1,
        ?string $trackId = 'track-1',
        array $ancestorIds = [],
    ): CandidateGroup {
        return new CandidateGroup($id, $parentId, $size, $trackId, $departmentId, $id, $ancestorIds);
    }

    private function room(string $id): CandidateRoom
    {
        return new CandidateRoom($id, 30, 'classroom', 'Salle '.$id);
    }
}

class ArrayEffectiveSessionProvider implements EffectiveSessionProvider
{
    /**
     * @param  list<CandidateSession>  $sessions
     * @param  list<TeacherUnavailabilitySlot>  $unavailabilities
     * @param  list<CalendarSuspensionPeriod>  $periods
     */
    public function __construct(
        private readonly array $sessions = [],
        private readonly array $unavailabilities = [],
        private readonly array $periods = [],
    ) {}

    public function sessionsFor(CandidateSession $candidate): iterable
    {
        return $this->sessions;
    }

    public function unavailabilitiesFor(array $teacherIds): iterable
    {
        return $this->unavailabilities;
    }

    public function suspensionPeriods(): iterable
    {
        return $this->periods;
    }
}
