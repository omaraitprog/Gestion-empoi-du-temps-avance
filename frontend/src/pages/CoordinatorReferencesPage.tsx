import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import { DataTable } from '../components/admin/AdminComponents';

type ReadOnlyReferences = {
  departments: { id: number; name: string }[];
  programs: { id: number; code: string; name: string }[];
  annual_tracks: {
    id: number;
    semester: number;
    regime: string;
    program: { code: string };
    academic_year: { label: string };
  }[];
  groups: {
    id: number;
    name: string;
    kind: string;
    size: number | null;
    parent: { name: string } | null;
  }[];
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

export default function CoordinatorReferencesPage() {
  const query = useQuery({
    queryKey: ['coordinator-references'],
    queryFn: async () => (await api.get<ReadOnlyReferences>('/api/coordinator/references')).data,
    retry: false,
  });

  const data = query.data;

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/app" className="text-sm font-medium text-[var(--color-sea-deep)] hover:underline">
        ← Tableau de bord
      </Link>
      <p className="mt-4 text-sm font-medium text-[var(--color-sea)]">Espace coordinateur</p>
      <h1 className="font-display mt-1 text-3xl font-semibold text-[var(--color-ink)]">Référentiels en lecture</h1>
      <p className="mt-2 text-sm text-slate-500">Structure de votre département — consultation seule (US-09).</p>

      {query.isPending && <p className="mt-5 text-slate-600">Chargement…</p>}
      {query.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les référentiels. Vérifiez la connexion API et vos droits coordinateur.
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
              title="Personnel"
              items={data.staff.map((item) => `${item.name} · ${item.email}${item.active ? '' : ' (inactif)'}`)}
            />
            <ListSection
              title="Salles"
              items={data.rooms.map((item) => `${item.name} · ${item.type} · ${item.capacity} places`)}
            />
          </div>
        </>
      )}
    </main>
  );
}
