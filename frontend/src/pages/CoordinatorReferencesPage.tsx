import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import { DataTable } from '../components/admin/AdminComponents';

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
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-3 text-lg font-semibold">{title}</h2><DataTable rows={rows} columns={[{ key: 'label', label: 'Élément', render: (row) => row.label }]} /></section>;
}

export default function CoordinatorReferencesPage() {
  const query = useQuery({ queryKey: ['coordinator-references'], queryFn: async () => (await api.get<ReadOnlyReferences>('/api/coordinator/references')).data });
  const data = query.data;

  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
    <Link to="/" className="text-sm font-medium text-sky-800 hover:underline">← Tableau de bord</Link>
    <p className="mt-4 text-sm font-medium text-sky-700">Espace coordinateur</p>
    <h1 className="mt-1 text-3xl font-semibold text-slate-950">Référentiels en lecture</h1>
    {query.isPending && <p className="mt-5 text-slate-600">Chargement…</p>}
    {query.isError && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">Impossible de charger les données de votre département. Vérifiez votre périmètre de coordination.</p>}
    {data && <>
      <p className="my-5 text-slate-700">Département : <strong>{data.departments.map((item) => item.name).join(', ')}</strong></p>
      <div className="grid gap-5 md:grid-cols-2">
        <ListSection title="Filières" items={data.programs.map((item) => `${item.code} · ${item.name}`)} />
        <ListSection title="Parcours annuels" items={data.annual_tracks.map((item) => `${item.program.code} · S${item.semester} · ${item.academic_year.label} · ${item.regime === 'initial' ? 'Formation initiale' : 'Temps aménagé'}`)} />
        <ListSection title="Groupes" items={data.groups.map((item) => `${item.name} · ${item.kind}${item.parent ? ` · parent : ${item.parent.name}` : ''}${item.size === null ? '' : ` · ${item.size} étudiants`}`)} />
        <ListSection title="Modules" items={data.modules.map((item) => `${item.code ? `${item.code} · ` : ''}${item.title}`)} />
        <ListSection title="Personnel du département" items={data.staff.map((item) => `${item.name} · ${item.email}${item.active ? '' : ' · compte désactivé'}`)} />
        <ListSection title="Salles disponibles" items={data.rooms.map((item) => `${item.name} · ${item.capacity} places · ${item.type}`)} />
      </div>
    </>}
  </main>;
}
