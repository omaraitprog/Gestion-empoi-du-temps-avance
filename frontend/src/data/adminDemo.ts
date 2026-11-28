export type DemoStaffAccount = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  role: 'teacher' | 'coordinator';
  department_id: number | null;
  department_name: string | null;
};

export type DemoDepartment = { id: number; name: string; active: boolean };
export type DemoProgram = { id: number; department_id: number; code: string; name: string; active: boolean };
export type DemoYear = { id: number; label: string; active: boolean };
export type DemoTrack = {
  id: number;
  program_id: number;
  academic_year_id: number;
  semester: number;
  regime: 'initial' | 'flexible';
  active: boolean;
};
export type DemoGroup = {
  id: number;
  annual_track_id: number;
  parent_id: number | null;
  name: string;
  kind: 'promotion' | 'section' | 'td' | 'tp';
  size: number | null;
  active: boolean;
};
export type DemoModule = { id: number; code: string | null; title: string; active: boolean };
export type DemoRoom = {
  id: number;
  name: string;
  building: string | null;
  capacity: number;
  type: 'amphi' | 'classroom' | 'computer' | 'lab';
  active: boolean;
};
export type DemoGrid = {
  id: number;
  regime: 'initial' | 'flexible';
  name: string;
  slots: { weekday: number; starts_at: string; ends_at: string }[];
};

export const demoDepartments: DemoDepartment[] = [
  { id: 1, name: 'Génie Bio-Industriel', active: true },
  { id: 2, name: 'Génie Électrique', active: true },
  { id: 3, name: 'Génie Informatique', active: true },
  { id: 4, name: 'Techniques de communication et de commercialisation', active: true },
  { id: 5, name: 'Techniques de Management', active: true },
];

export const demoAdminPrograms: DemoProgram[] = [
  { id: 1, department_id: 3, code: 'GLIN', name: 'Génie Logiciel et Informatique', active: true },
  { id: 2, department_id: 3, code: 'GLIN-TA', name: 'Génie Logiciel (temps aménagé)', active: true },
  { id: 3, department_id: 5, code: 'MCD-TA', name: 'Management Commercial Digital', active: true },
  { id: 4, department_id: 4, code: 'CDL2', name: 'Communication Digitale', active: true },
];

export const demoAdminYears: DemoYear[] = [{ id: 1, label: '2026-2027', active: true }];

export const demoAdminTracks: DemoTrack[] = [
  { id: 1, program_id: 1, academic_year_id: 1, semester: 5, regime: 'initial', active: true },
  { id: 2, program_id: 2, academic_year_id: 1, semester: 5, regime: 'flexible', active: true },
  { id: 3, program_id: 3, academic_year_id: 1, semester: 5, regime: 'flexible', active: true },
  { id: 4, program_id: 4, academic_year_id: 1, semester: 3, regime: 'initial', active: true },
];

export const demoAdminGroups: DemoGroup[] = [
  { id: 1, annual_track_id: 1, parent_id: null, name: 'GLIN S5', kind: 'promotion', size: 60, active: true },
  { id: 2, annual_track_id: 4, parent_id: null, name: 'CDL2', kind: 'promotion', size: 48, active: true },
  { id: 3, annual_track_id: 4, parent_id: 2, name: 'G1', kind: 'td', size: 24, active: true },
  { id: 4, annual_track_id: 4, parent_id: 2, name: 'G2', kind: 'td', size: 24, active: true },
];

export const demoAdminModules: DemoModule[] = [
  { id: 1, code: 'ALG', title: 'Algorithmique avancée', active: true },
  { id: 2, code: 'RES', title: 'Réseaux', active: true },
  { id: 3, code: null, title: 'Entrepreneuriat et innovation digitale', active: true },
];

export const demoAdminRooms: DemoRoom[] = [
  { id: 1, name: 'Amphi 1', building: 'A', capacity: 120, type: 'amphi', active: true },
  { id: 2, name: 'Salle 101', building: 'B', capacity: 40, type: 'classroom', active: true },
  { id: 3, name: 'INFO2', building: 'C', capacity: 30, type: 'computer', active: true },
  { id: 4, name: 'INFO4', building: 'C', capacity: 30, type: 'computer', active: true },
];

export const demoAdminGrids: DemoGrid[] = [
  {
    id: 1,
    regime: 'initial',
    name: 'Formation initiale',
    slots: [
      { weekday: 1, starts_at: '08:30', ends_at: '10:15' },
      { weekday: 1, starts_at: '10:30', ends_at: '12:15' },
      { weekday: 1, starts_at: '14:30', ends_at: '16:15' },
      { weekday: 1, starts_at: '16:30', ends_at: '18:15' },
    ],
  },
  {
    id: 2,
    regime: 'flexible',
    name: 'Temps aménagé',
    slots: [
      { weekday: 2, starts_at: '18:30', ends_at: '21:30' },
      { weekday: 6, starts_at: '09:00', ends_at: '12:00' },
    ],
  },
];

export const initialDemoStaff: DemoStaffAccount[] = [
  {
    id: 1,
    name: 'A. Benali',
    email: 'enseignant.demo@uiz.ac.ma',
    active: true,
    role: 'teacher',
    department_id: 3,
    department_name: 'Génie Informatique',
  },
  {
    id: 2,
    name: 'Coordinateur GLIN',
    email: 'coordinateur.demo@uiz.ac.ma',
    active: true,
    role: 'coordinator',
    department_id: 3,
    department_name: 'Génie Informatique',
  },
  {
    id: 3,
    name: 'S. El Amrani',
    email: 's.elamrani@uiz.ac.ma',
    active: true,
    role: 'teacher',
    department_id: 4,
    department_name: 'Techniques de communication et de commercialisation',
  },
];

export const STAFF_STORAGE_KEY = 'esta_admin_staff_demo';
export const REFS_STORAGE_KEY = 'esta_admin_refs_demo';
