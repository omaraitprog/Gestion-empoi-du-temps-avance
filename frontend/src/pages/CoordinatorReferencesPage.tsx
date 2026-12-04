import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import PageHeader from '../components/ui/PageHeader';
import FilterTabs from '../components/ui/FilterTabs';
import CollapsibleList from '../components/ui/CollapsibleList';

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

type TabId = 'programs' | 'tracks' | 'groups' | 'modules' | 'staff' | 'rooms';

const LIST_LIMIT = 4;

export default function CoordinatorReferencesPage() {
  const [tab, setTab] = useState<TabId>('programs');
  const query = useQuery({
    queryKey: ['coordinator-references'],
    queryFn: async () => (await api.get<ReadOnlyReferences>('/api/coordinator/references')).data,
    retry: false,
  });

  const data = query.data;
  const lists: Record<TabId, { id: number; label: string; subtitle?: string }[]> = {
    programs: (data?.programs ?? []).map((item) => ({ id: item.id, label: `${item.code} · ${item.name}` })),
    tracks: (data?.annual_tracks ?? []).map((item) => ({
      id: item.id,
      label: `${item.program.code} · S${item.semester} · ${item.academic_year.label}`,
      subtitle: item.regime === 'initial' ? 'Formation initiale' : 'Temps aménagé',
    })),
    groups: (data?.groups ?? []).map((item) => ({
      id: item.id,
      label: `${item.name} · ${item.kind}${item.parent ? ` · parent : ${item.parent.name}` : ''}`,
      subtitle: item.size === null ? undefined : `${item.size} étudiants`,
    })),
    modules: (data?.modules ?? []).map((item) => ({
      id: item.id,
      label: `${item.code ? `${item.code} · ` : ''}${item.title}`,
    })),
    staff: (data?.staff ?? []).map((item) => ({
      id: item.id,
      label: `${item.name} · ${item.email}`,
      subtitle: item.active ? 'Actif' : 'Inactif',
    })),
    rooms: (data?.rooms ?? []).map((item) => ({
      id: item.id,
      label: `${item.name} · ${item.type}`,
      subtitle: `${item.capacity} places`,
    })),
  };

  return (
    <div>
      <PageHeader
        title="Référentiels"
        countLabel={`${lists[tab].length} élément${lists[tab].length > 1 ? 's' : ''} · aperçu limité.`}
        description="Structure de votre département — consultation seule."
      />

      {data && (
        <p className="mt-3 text-sm text-slate-400">
          Département : <strong className="text-[var(--color-ink)]">{data.departments.map((item) => item.name).join(', ')}</strong>
        </p>
      )}

      <div className="mt-6">
      <FilterTabs
        tabs={[
          { id: 'programs', label: 'Filières' },
          { id: 'tracks', label: 'Parcours' },
          { id: 'groups', label: 'Groupes' },
          { id: 'modules', label: 'Modules' },
          { id: 'staff', label: 'Personnel' },
          { id: 'rooms', label: 'Salles' },
        ]}
        value={tab}
        onChange={setTab}
      />
      </div>

      {query.isPending && <p className="mt-6 text-sm text-slate-400">Chargement…</p>}
      {query.isError && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger les référentiels. Vérifiez la connexion API et vos droits coordinateur.
        </p>
      )}

      {data && (
        <div className="surface mt-6 rounded-2xl p-5">
          <CollapsibleList
            items={lists[tab]}
            limit={LIST_LIMIT}
            getKey={(item) => item.id}
            empty="Aucun élément."
            renderItem={(item) => (
              <div className="py-3 text-sm">
                <p className="font-medium text-[var(--color-ink)]">{item.label}</p>
                {item.subtitle ? <p className="mt-0.5 text-xs text-slate-400">{item.subtitle}</p> : null}
              </div>
            )}
          />
        </div>
      )}
    </div>
  );
}
