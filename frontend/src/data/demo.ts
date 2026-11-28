/** Données de démonstration UI — remplacées progressivement par l’API. */

export type DemoOccurrence = {
  id: string;
  date: string;
  start: string;
  end: string;
  module: string;
  type: string;
  teachers: string[];
  groups: string[];
  room: string | null;
  online: boolean;
  /** Réservé aux comptes connectés — jamais exposé comme donnée « publique » seule. */
  onlineUrl?: string;
  program: string;
};

export type DemoAnnouncement = {
  id: string;
  status: 'proposed' | 'validated' | 'rejected';
  type: 'online' | 'cancel' | 'postpone' | 'retake' | 'room_change';
  body: string;
  teacher: string;
  program: string;
  occurrenceDate: string;
  onlineUrl?: string;
  room?: string;
  /** Séance touchant plusieurs départements → validation admin uniquement. */
  interDepartment?: boolean;
};

export type DemoVersion = {
  id: string;
  program: string;
  number: number;
  status: 'draft' | 'submitted' | 'published' | 'archived';
  effectiveFrom: string | null;
  reason: string | null;
  author: string;
};

export const demoPrograms = [
  { id: '01HXGLIN', code: 'GLIN', name: 'Génie Logiciel et Informatique', regime: 'initial', semester: 5 },
  { id: '01HXGLTA', code: 'GLIN-TA', name: 'Génie Logiciel (temps aménagé)', regime: 'flexible', semester: 5 },
  { id: '01HXMCDT', code: 'MCD-TA', name: 'Management Commercial Digital', regime: 'flexible', semester: 5 },
  { id: '01HXCDL2', code: 'CDL2', name: 'Communication Digitale', regime: 'initial', semester: 3 },
];

export const demoGroups = [
  { id: 'g1', programId: '01HXCDL2', name: 'CDL2', parent: null },
  { id: 'g2', programId: '01HXCDL2', name: 'G1', parent: 'CDL2' },
  { id: 'g3', programId: '01HXCDL2', name: 'G2', parent: 'CDL2' },
  { id: 'g4', programId: '01HXGLIN', name: 'GLIN S5', parent: null },
];

export const demoTeachers = [
  'A. Benali',
  'S. El Amrani',
  'M. Ouazzani',
  'K. Idrissi',
  'N. Chraibi',
];

export const demoRooms = ['Salle 101', 'Salle 102', 'Amphi 1', 'INFO2', 'INFO3', 'INFO4'];

export const demoOccurrences: DemoOccurrence[] = [
  {
    id: '1',
    date: '2026-11-30',
    start: '08:30',
    end: '10:15',
    module: 'Algorithmique avancée',
    type: 'Cours',
    teachers: ['A. Benali'],
    groups: ['GLIN S5'],
    room: 'Amphi 1',
    online: false,
    program: 'GLIN',
  },
  {
    id: '2',
    date: '2026-11-30',
    start: '10:30',
    end: '12:15',
    module: 'Bases de données',
    type: 'TD',
    teachers: ['S. El Amrani'],
    groups: ['G1'],
    room: 'INFO2',
    online: false,
    program: 'CDL2',
  },
  {
    id: '3',
    date: '2026-12-01',
    start: '14:30',
    end: '16:15',
    module: 'Réseaux',
    type: 'TP',
    teachers: ['M. Ouazzani'],
    groups: ['GLIN S5'],
    room: 'INFO4',
    online: false,
    program: 'GLIN',
  },
  {
    id: '4',
    date: '2026-12-02',
    start: '18:30',
    end: '21:30',
    module: 'Entrepreneuriat et innovation digitale',
    type: 'Cours/TD',
    teachers: ['K. Idrissi'],
    groups: ['GLIN-TA', 'MCD-TA'],
    room: null,
    online: true,
    onlineUrl: 'https://meet.example.edu/entrepreneuriat-glin-ta',
    program: 'GLIN-TA',
  },
  {
    id: '5',
    date: '2026-12-05',
    start: '09:00',
    end: '12:00',
    module: 'Langues et communication',
    type: 'TD',
    teachers: ['N. Chraibi'],
    groups: ['GLIN-TA', 'MCD-TA'],
    room: 'Salle 101',
    online: false,
    program: 'GLIN-TA',
  },
];

export const demoAnnouncements: DemoAnnouncement[] = [
  {
    id: 'a1',
    status: 'validated',
    type: 'online',
    body: 'Le cours de Réseaux du mardi est assuré en ligne exceptionnellement.',
    teacher: 'M. Ouazzani',
    program: 'GLIN',
    occurrenceDate: '2026-12-01',
    onlineUrl: 'https://meet.example.edu/reseaux-glin',
  },
  {
    id: 'a2',
    status: 'proposed',
    type: 'room_change',
    body: 'Changement de salle pour le TD Bases de données : passage en Salle 103.',
    teacher: 'S. El Amrani',
    program: 'CDL2',
    occurrenceDate: '2026-11-30',
    room: 'Salle 103',
  },
  {
    id: 'a3',
    status: 'validated',
    type: 'cancel',
    body: 'Séance d’Algorithmique annulée le lundi 30/11 — report à préciser.',
    teacher: 'A. Benali',
    program: 'GLIN',
    occurrenceDate: '2026-11-30',
  },
  {
    id: 'a4',
    status: 'proposed',
    type: 'postpone',
    body: 'Report du TP Réseaux au jeudi 14:30 (salle INFO4).',
    teacher: 'M. Ouazzani',
    program: 'GLIN',
    occurrenceDate: '2026-12-04',
  },
  {
    id: 'a5',
    status: 'proposed',
    type: 'online',
    body: 'Séance partagée Entrepreneuriat exceptionnellement en ligne.',
    teacher: 'K. Idrissi',
    program: 'GLIN-TA',
    occurrenceDate: '2026-12-02',
    onlineUrl: 'https://meet.example.edu/entrepreneuriat',
    interDepartment: true,
  },
];

export const demoVersions: DemoVersion[] = [
  {
    id: 'v1',
    program: 'GLIN',
    number: 3,
    status: 'published',
    effectiveFrom: '2026-11-18',
    reason: 'RECT3 — ajustement TP réseaux',
    author: 'Coordinateur GLIN',
  },
  {
    id: 'v2',
    program: 'GLIN',
    number: 4,
    status: 'submitted',
    effectiveFrom: null,
    reason: 'Ajout séance partagée Entrepreneuriat',
    author: 'Coordinateur GLIN',
  },
  {
    id: 'v3',
    program: 'CDL2',
    number: 1,
    status: 'draft',
    effectiveFrom: null,
    reason: null,
    author: 'Coordinateur TCC',
  },
  {
    id: 'v4',
    program: 'GLIN-TA',
    number: 2,
    status: 'published',
    effectiveFrom: '2026-11-23',
    reason: 'Publication initiale temps aménagé',
    author: 'Administrateur',
  },
];

export const demoUnavailabilities = [
  { id: 'u1', kind: 'weekly' as const, weekday: 'Mercredi', start: '14:30', end: '18:15', note: 'Réunion département' },
  { id: 'u2', kind: 'dated' as const, date: '2026-12-10', start: '08:30', end: '12:15', note: 'Mission' },
];

export const demoPeriods = [
  { id: 'p1', type: 'ds' as const, label: 'Semaine de DS S5', start: '2026-12-15', end: '2026-12-20', scope: 'École' },
  { id: 'p2', type: 'retake' as const, label: 'Rattrapages S5', start: '2026-12-22', end: '2026-12-27', scope: 'École' },
  { id: 'p3', type: 'defense' as const, label: 'Soutenances Génie Informatique', start: '2027-01-05', end: '2027-01-09', scope: 'Génie Informatique' },
];

export const demoExamSessions = [
  { id: 'e1', module: 'Algorithmique avancée', date: '2026-12-16', start: '08:30', end: '10:30', room: 'Amphi 1', program: 'GLIN' },
  { id: 'e2', module: 'Bases de données', date: '2026-12-17', start: '10:30', end: '12:30', room: 'Amphi 2', program: 'CDL2' },
  { id: 'e3', module: 'Réseaux', date: '2026-12-18', start: '14:30', end: '16:30', room: 'Salle 102', program: 'GLIN' },
];

export const announcementTypeLabels: Record<DemoAnnouncement['type'], string> = {
  online: 'Séance en ligne',
  cancel: 'Annulation',
  postpone: 'Report',
  retake: 'Rattrapage',
  room_change: 'Changement de salle',
};

export const versionStatusLabels: Record<DemoVersion['status'], string> = {
  draft: 'Brouillon',
  submitted: 'Soumis',
  published: 'Publié',
  archived: 'Archivé',
};
