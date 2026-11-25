import type { Column } from '../../components/DataTable';

export type FieldType = 'text' | 'email' | 'password' | 'number' | 'date' | 'time' | 'select' | 'checkbox';

export type FieldConfig = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  optionsFrom?: string;
  optionLabel?: (item: Record<string, unknown>) => string;
  placeholder?: string;
};

export type ResourceConfig = {
  key: string;
  path: string;
  title: string;
  description: string;
  columns: Column<Record<string, any>>[];
  fields: FieldConfig[];
  importPath?: string;
  importHint?: string;
};

const seanceTypes = [
  { value: 'cours', label: 'Cours' },
  { value: 'td', label: 'TD' },
  { value: 'tp', label: 'TP' },
];

const salleTypes = [
  { value: 'amphi', label: 'Amphi' },
  { value: 'cours', label: 'Cours' },
  { value: 'tp', label: 'TP' },
];

export const resources: ResourceConfig[] = [
  {
    key: 'annees-universitaires',
    path: '/api/annees-universitaires',
    title: 'Années universitaires',
    description: 'Définir l’année active et ses dates.',
    columns: [
      { key: 'libelle', header: 'Libellé', render: (r) => r.libelle },
      { key: 'dates', header: 'Période', render: (r) => `${r.date_debut} → ${r.date_fin}` },
      { key: 'active', header: 'Active', render: (r) => (r.active ? 'Oui' : 'Non') },
    ],
    fields: [
      { name: 'libelle', label: 'Libellé', type: 'text', required: true },
      { name: 'date_debut', label: 'Date début', type: 'date', required: true },
      { name: 'date_fin', label: 'Date fin', type: 'date', required: true },
      { name: 'active', label: 'Année active', type: 'checkbox' },
    ],
  },
  {
    key: 'facultes',
    path: '/api/facultes',
    title: 'Facultés',
    description: 'Racine de la hiérarchie académique.',
    columns: [{ key: 'nom', header: 'Nom', render: (r) => r.nom }],
    fields: [{ name: 'nom', label: 'Nom', type: 'text', required: true }],
  },
  {
    key: 'departements',
    path: '/api/departements',
    title: 'Départements',
    description: 'Rattachés à une faculté.',
    columns: [
      { key: 'nom', header: 'Nom', render: (r) => r.nom },
      { key: 'faculte', header: 'Faculté', render: (r) => r.faculte?.nom ?? r.faculte_id },
    ],
    fields: [
      {
        name: 'faculte_id',
        label: 'Faculté',
        type: 'select',
        required: true,
        optionsFrom: '/api/facultes',
        optionLabel: (i) => String(i.nom),
      },
      { name: 'nom', label: 'Nom', type: 'text', required: true },
    ],
  },
  {
    key: 'filieres',
    path: '/api/filieres',
    title: 'Filières',
    description: 'Parcours rattachés à un département.',
    columns: [
      { key: 'nom', header: 'Nom', render: (r) => r.nom },
      {
        key: 'departement',
        header: 'Département',
        render: (r) => r.departement?.nom ?? r.departement_id,
      },
    ],
    fields: [
      {
        name: 'departement_id',
        label: 'Département',
        type: 'select',
        required: true,
        optionsFrom: '/api/departements',
        optionLabel: (i) => String(i.nom),
      },
      { name: 'nom', label: 'Nom', type: 'text', required: true },
    ],
  },
  {
    key: 'niveaux',
    path: '/api/niveaux',
    title: 'Niveaux',
    description: 'L1, L2, M1… par filière.',
    columns: [
      { key: 'nom', header: 'Nom', render: (r) => r.nom },
      { key: 'filiere', header: 'Filière', render: (r) => r.filiere?.nom ?? r.filiere_id },
    ],
    fields: [
      {
        name: 'filiere_id',
        label: 'Filière',
        type: 'select',
        required: true,
        optionsFrom: '/api/filieres',
        optionLabel: (i) => String(i.nom),
      },
      { name: 'nom', label: 'Nom', type: 'text', required: true, placeholder: 'L1' },
    ],
  },
  {
    key: 'groupes',
    path: '/api/groupes',
    title: 'Groupes',
    description: 'Groupes TD/TP d’un niveau.',
    columns: [
      { key: 'nom', header: 'Nom', render: (r) => r.nom },
      { key: 'effectif', header: 'Effectif', render: (r) => r.effectif },
      { key: 'niveau', header: 'Niveau', render: (r) => r.niveau?.nom ?? r.niveau_id },
    ],
    fields: [
      {
        name: 'niveau_id',
        label: 'Niveau',
        type: 'select',
        required: true,
        optionsFrom: '/api/niveaux',
        optionLabel: (i) => String(i.nom),
      },
      { name: 'nom', label: 'Nom', type: 'text', required: true, placeholder: 'G1' },
      { name: 'effectif', label: 'Effectif', type: 'number' },
    ],
  },
  {
    key: 'semestres',
    path: '/api/semestres',
    title: 'Semestres',
    description: 'Semestre 1 ou 2 lié à un niveau et une année.',
    columns: [
      { key: 'numero', header: 'N°', render: (r) => `S${r.numero}` },
      { key: 'niveau', header: 'Niveau', render: (r) => r.niveau?.nom ?? r.niveau_id },
      {
        key: 'annee',
        header: 'Année',
        render: (r) => r.annee_universitaire?.libelle ?? r.annee_universitaire_id,
      },
      { key: 'dates', header: 'Période', render: (r) => `${r.date_debut} → ${r.date_fin}` },
    ],
    fields: [
      {
        name: 'niveau_id',
        label: 'Niveau',
        type: 'select',
        required: true,
        optionsFrom: '/api/niveaux',
        optionLabel: (i) => String(i.nom),
      },
      {
        name: 'annee_universitaire_id',
        label: 'Année universitaire',
        type: 'select',
        required: true,
        optionsFrom: '/api/annees-universitaires',
        optionLabel: (i) => String(i.libelle),
      },
      {
        name: 'numero',
        label: 'Numéro',
        type: 'select',
        required: true,
        options: [
          { value: '1', label: 'Semestre 1' },
          { value: '2', label: 'Semestre 2' },
        ],
      },
      { name: 'date_debut', label: 'Date début', type: 'date', required: true },
      { name: 'date_fin', label: 'Date fin', type: 'date', required: true },
    ],
  },
  {
    key: 'modules',
    path: '/api/modules',
    title: 'Modules',
    description: 'Modules d’un semestre.',
    columns: [
      { key: 'code', header: 'Code', render: (r) => r.code },
      { key: 'intitule', header: 'Intitulé', render: (r) => r.intitule },
      { key: 'semestre', header: 'Semestre', render: (r) => r.semestre_id },
    ],
    fields: [
      {
        name: 'semestre_id',
        label: 'Semestre',
        type: 'select',
        required: true,
        optionsFrom: '/api/semestres',
        optionLabel: (i) => `S${i.numero} (#${i.id})`,
      },
      { name: 'code', label: 'Code', type: 'text', required: true },
      { name: 'intitule', label: 'Intitulé', type: 'text', required: true },
    ],
  },
  {
    key: 'module-charges',
    path: '/api/module-charges',
    title: 'Charges des modules',
    description: 'Volumes cours / TD / TP.',
    columns: [
      { key: 'module', header: 'Module', render: (r) => r.module?.code ?? r.module_id },
      { key: 'type', header: 'Type', render: (r) => r.type },
      { key: 'volume', header: 'Volume total (h)', render: (r) => r.volume_total_h },
      { key: 'creneaux', header: 'Créneaux/sem.', render: (r) => r.creneaux_par_semaine },
    ],
    fields: [
      {
        name: 'module_id',
        label: 'Module',
        type: 'select',
        required: true,
        optionsFrom: '/api/modules',
        optionLabel: (i) => `${i.code} — ${i.intitule}`,
      },
      { name: 'type', label: 'Type', type: 'select', required: true, options: seanceTypes },
      { name: 'volume_total_h', label: 'Volume total (h)', type: 'number' },
      { name: 'heures_par_semaine', label: 'Heures / semaine', type: 'number' },
      { name: 'creneaux_par_semaine', label: 'Créneaux / semaine', type: 'number' },
      { name: 'necessite_groupes', label: 'Nécessite groupes', type: 'checkbox' },
    ],
  },
  {
    key: 'salles',
    path: '/api/salles',
    title: 'Salles',
    description: 'Amphis, salles de cours et TP.',
    columns: [
      { key: 'nom', header: 'Nom', render: (r) => r.nom },
      { key: 'type', header: 'Type', render: (r) => r.type },
      { key: 'capacite', header: 'Capacité', render: (r) => r.capacite },
    ],
    fields: [
      { name: 'nom', label: 'Nom', type: 'text', required: true },
      { name: 'type', label: 'Type', type: 'select', required: true, options: salleTypes },
      { name: 'capacite', label: 'Capacité', type: 'number', required: true },
    ],
  },
  {
    key: 'enseignants',
    path: '/api/enseignants',
    title: 'Enseignants',
    description: 'Comptes enseignants et rattachement département.',
    importPath: '/api/enseignants/import',
    importHint: 'CSV: name,email,password,departement_id,max_creneaux_jour',
    columns: [
      { key: 'name', header: 'Nom', render: (r) => r.user?.name },
      { key: 'email', header: 'E-mail', render: (r) => r.user?.email },
      {
        key: 'departement',
        header: 'Département',
        render: (r) => r.departement?.nom ?? r.departement_id ?? '—',
      },
    ],
    fields: [
      { name: 'name', label: 'Nom', type: 'text', required: true },
      { name: 'email', label: 'E-mail', type: 'email', required: true },
      { name: 'password', label: 'Mot de passe', type: 'password', required: true },
      {
        name: 'departement_id',
        label: 'Département',
        type: 'select',
        optionsFrom: '/api/departements',
        optionLabel: (i) => String(i.nom),
      },
      { name: 'max_creneaux_jour', label: 'Max créneaux / jour', type: 'number' },
    ],
  },
  {
    key: 'etudiants',
    path: '/api/etudiants',
    title: 'Étudiants',
    description: 'Comptes étudiants, niveau et groupe.',
    importPath: '/api/etudiants/import',
    importHint: 'CSV: name,email,password,niveau_id,groupe_id',
    columns: [
      { key: 'name', header: 'Nom', render: (r) => r.user?.name },
      { key: 'email', header: 'E-mail', render: (r) => r.user?.email },
      { key: 'niveau', header: 'Niveau', render: (r) => r.niveau?.nom ?? r.niveau_id },
      { key: 'groupe', header: 'Groupe', render: (r) => r.groupe?.nom ?? r.groupe_id ?? '—' },
    ],
    fields: [
      { name: 'name', label: 'Nom', type: 'text', required: true },
      { name: 'email', label: 'E-mail', type: 'email', required: true },
      { name: 'password', label: 'Mot de passe', type: 'password', required: true },
      {
        name: 'niveau_id',
        label: 'Niveau',
        type: 'select',
        required: true,
        optionsFrom: '/api/niveaux',
        optionLabel: (i) => String(i.nom),
      },
      {
        name: 'groupe_id',
        label: 'Groupe',
        type: 'select',
        optionsFrom: '/api/groupes',
        optionLabel: (i) => String(i.nom),
      },
    ],
  },
  {
    key: 'surveillants',
    path: '/api/surveillants',
    title: 'Surveillants',
    description: 'Comptes surveillants d’examens.',
    columns: [
      { key: 'name', header: 'Nom', render: (r) => r.user?.name },
      { key: 'email', header: 'E-mail', render: (r) => r.user?.email },
    ],
    fields: [
      { name: 'name', label: 'Nom', type: 'text', required: true },
      { name: 'email', label: 'E-mail', type: 'email', required: true },
      { name: 'password', label: 'Mot de passe', type: 'password', required: true },
    ],
  },
  {
    key: 'enseignant-modules',
    path: '/api/enseignant-modules',
    title: 'Affectations enseignant ↔ module',
    description: 'Qui enseigne quel type de séance.',
    columns: [
      {
        key: 'enseignant',
        header: 'Enseignant',
        render: (r) => r.enseignant?.user?.name ?? r.enseignant_id,
      },
      { key: 'module', header: 'Module', render: (r) => r.module?.code ?? r.module_id },
      { key: 'type', header: 'Type', render: (r) => r.type },
      { key: 'groupe', header: 'Groupe', render: (r) => r.groupe?.nom ?? r.groupe_id ?? '—' },
    ],
    fields: [
      {
        name: 'enseignant_id',
        label: 'Enseignant',
        type: 'select',
        required: true,
        optionsFrom: '/api/enseignants',
        optionLabel: (i) => String((i.user as { name?: string } | undefined)?.name ?? i.id),
      },
      {
        name: 'module_id',
        label: 'Module',
        type: 'select',
        required: true,
        optionsFrom: '/api/modules',
        optionLabel: (i) => `${i.code} — ${i.intitule}`,
      },
      { name: 'type', label: 'Type', type: 'select', required: true, options: seanceTypes },
      {
        name: 'groupe_id',
        label: 'Groupe (optionnel)',
        type: 'select',
        optionsFrom: '/api/groupes',
        optionLabel: (i) => String(i.nom),
      },
    ],
  },
  {
    key: 'creneaux',
    path: '/api/creneaux',
    title: 'Créneaux',
    description: 'Référentiel S1–S4 (seedés).',
    columns: [
      { key: 'numero', header: 'N°', render: (r) => `S${r.numero}` },
      {
        key: 'horaire',
        header: 'Horaire',
        render: (r) => `${r.heure_debut} – ${r.heure_fin}`,
      },
      {
        key: 'samedi',
        header: 'Ouvert samedi',
        render: (r) => (r.ouvert_samedi ? 'Oui' : 'Non'),
      },
    ],
    fields: [
      { name: 'numero', label: 'Numéro (1-4)', type: 'number', required: true },
      { name: 'heure_debut', label: 'Heure début', type: 'time', required: true },
      { name: 'heure_fin', label: 'Heure fin', type: 'time', required: true },
      { name: 'ouvert_samedi', label: 'Ouvert le samedi', type: 'checkbox' },
    ],
  },
  {
    key: 'jours-bloques',
    path: '/api/jours-bloques',
    title: 'Jours bloqués',
    description: 'Vacances et jours fériés.',
    columns: [
      { key: 'date', header: 'Date', render: (r) => r.date },
      { key: 'motif', header: 'Motif', render: (r) => r.motif },
    ],
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'motif', label: 'Motif', type: 'text', required: true, placeholder: 'vacances / férié' },
    ],
  },
];

export function getResource(key: string) {
  return resources.find((r) => r.key === key);
}
