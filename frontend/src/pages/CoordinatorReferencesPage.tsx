import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/admin/AdminComponents';
import {
  coordinatorDepartment,
  departmentPrograms,
  departmentTeachersDemo,
} from '../lib/coordinatorScope';
import { demoGroups, demoRooms } from '../data/demo';

type ReadOnlyReferences = {
  departments: { id: number; name: string }[];
  programs: { id: number; code: string; name: string }[];
  annual_tracks: { id: number; semester: number; regime: string; program: { code: string }; academic_year: { label: string } }[];
  groups: { id: number; name: string; kind: string; size: number | null; parent: { name: string } | null }[];
  modules: { id: number; code: string | null; title: string }[];
  staff: { id: number; name: string; email: string; active: boolean }[];
  rooms: { id: number; name: string; capacity: number; type: string }[];
};

function ListSection({ title, items }: { title: string; items: string[] }) {
  const rows = items.map((label, id) => ({ id, label }));
  return (
    <section className="surface rounded-2xl p-5">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <DataTable rows={rows} columns={[{ key: 'label', label: 'Élément', render: (row) => row.label }]} />
    </section>
  );
}

function demoReferences(user: ReturnType<typeof useAuth>['user']): ReadOnlyReferences {
  const programs = departmentPrograms(user);
  const codes = new Set(programs.map((p) => p.code));
  const dept = coordinatorDepartment(user) ?? 'Génie Informatique';
  return {
    departments: [{ id: 3, name: dept }],
    programs: programs.map((p, i) => ({ id: i + 1, code: p.code, name: p.name })),
    annual_tracks: programs.map((p, i) => ({
      id: i + 1,
      semester: p.semester,
      regime: p.regime,
      program: { code: p.code },
      academic_year: { label: '2026-2027' },
    })),
    groups: demoGroups
      .filter((g) => programs.some((p) => p.id === g.programId))
      .map((g, i) => ({ id: i + 1, name: g.name, kind: 'td', size: null, parent: g.parent ? { name: g.parent } : null })),
    modules: [
      { id: 1, code: 'ALG', title: 'Algorithmique avancée' },
      { id: 2, code: 'RES', title: 'Réseaux' },
      { id: 3, code: null, title: 'Entrepreneuriat et innovation digitale' },
    ].filter((_, i) => codes.has('GLIN') || i < 2),
    staff: departmentTeachersDemo.map((t, i) => ({ id: i + 1, name: t.name, email: t.email, active: true })),
    rooms: demoRooms.map((name, i) => ({ id: i + 1, name, capacity: 40, type: name.startsWith('INFO') ? 'info' : 'salle' })),
  };
}

export default function CoordinatorReferencesPage() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['coordinator-references'],
    queryFn: async () => (await api.get<ReadOnlyReferences>('/api/coordinator/references')).data,
    retry: false,
  });

  const data = query.data ?? (query.isError || user?.demo ? demoReferences(user) : undefined);
  const usingDemo = !query.data && Boolean(data);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/app" className="text-sm font-medium text-[var(--color-sea-deep)] hover:underline">
        ← Tableau de bord
      </Link>
      <p className="mt-4 text-sm font-medium text-[var(--color-sea)]">Espace coordinateur</p>
      <h1 className="font-display mt-1 text-3xl font-semibold text-[var(--color-ink)]">Référentiels en lecture</h1>
      <p className="mt-2 text-sm text-slate-500">Structure de votre département — consultation seule (US-09).</p>

      {query.isPending && !data && <p className="mt-5 text-slate-600">Chargement…</p>}
      {usingDemo && (
        <p className="mt-4 rounded-xl bg-[var(--color-sand)] px-3 py-2 text-sm text-slate-600">
          Affichage de démonstration (API référentiels indisponible ou session démo).
        </p>
      )}

      {data && (
        <>
          <p className="my-5 text-slate-700">
            Département : <strong>{data.departments.map((item) => item.name).join(', ')}</strong>
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <ListSection title="Filières" items={data.programs.map((item) => `${item.code} · ${item.name}`)} />
            <ListSection
              title="Parcours annuels"
              items={data.annual_tracks.map(
                (item) =>
                  `${item.program.code} · S${item.semester} · ${item.academic_year.label} · ${
                    item.regime === 'initial' ? 'Formation initiale' : 'Temps aménagé'
                  }`,
              )}
            />
            <ListSection
              title="Groupes"
              items={data.groups.map(
                (item) =>
                  `${item.name} · ${item.kind}${item.parent ? ` · parent : ${item.parent.name}` : ''}${
                    item.size === null ? '' : ` · ${item.size} étudiants`
                  }`,
              )}
            />
            <ListSection
              title="Modules"
              items={data.modules.map((item) => `${item.code ? `${item.code} · ` : ''}${item.title}`)}
            />
            <ListSection
              title="Personnel du département"
              items={data.staff.map((item) => `${item.name} · ${item.email}${item.active ? '' : ' · compte désactivé'}`)}
            />
            <ListSection
              title="Salles (consultation)"
              items={data.rooms.map((item) => `${item.name} · ${item.capacity} places · ${item.type}`)}
            />
          </div>
        </>
      )}
    </main>
  );
}
