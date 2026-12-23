import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../api/client';
import PageHeader from '../components/ui/PageHeader';
import FilterTabs from '../components/ui/FilterTabs';
import CollapsibleList from '../components/ui/CollapsibleList';
import { flattenGroupTree, groupTitle } from '../lib/groups';
import { groupSubtitle, moduleSubtitle, roomTypeLabel, trackLabel } from '../lib/labels';

type ReadOnlyReferences = {
  departments: { id: number; name: string }[];
  programs: { id: number; code: string; name: string }[];
  annual_tracks: {
    id: number;
    semester: number;
    regime: string;
    program: { id: number; code: string };
    academic_year: { label: string };
  }[];
  groups: {
    id: number;
    annual_track_id: number;
    parent_id: number | null;
    name: string;
    kind: string;
    size: number | null;
    parent: { name: string } | null;
  }[];
  modules: { id: number; code: string | null; title: string; annual_tracks: { id: number }[] }[];
  staff: { id: number; name: string; email: string; active: boolean }[];
  rooms: { id: number; name: string; capacity: number; type: string }[];
};

type TabId = 'programs' | 'tracks' | 'groups' | 'modules' | 'staff' | 'rooms';

const LIST_LIMIT = 4;

export default function CoordinatorReferencesPage() {
  const [tab, setTab] = useState<TabId>('programs');
  const [moduleProgramId, setModuleProgramId] = useState<number | ''>('');
  const query = useQuery({
    queryKey: ['coordinator-references'],
    queryFn: async () => (await api.get<ReadOnlyReferences>('/api/coordinator/references')).data,
    retry: false,
  });

  const data = query.data;
  const selectedModuleProgramId = moduleProgramId || data?.programs[0]?.id || '';
  const visibleModules = useMemo(() => {
    const trackIds = new Set(
      (data?.annual_tracks ?? [])
        .filter((track) => track.program.id === selectedModuleProgramId)
        .map((track) => track.id),
    );
    return (data?.modules ?? []).filter((module) => module.annual_tracks.some((track) => trackIds.has(track.id)));
  }, [data?.annual_tracks, data?.modules, selectedModuleProgramId]);
  const lists: Record<TabId, { id: number; label: string; subtitle?: string }[]> = {
    programs: (data?.programs ?? []).map((item) => ({ id: item.id, label: `${item.code} · ${item.name}` })),
    tracks: (data?.annual_tracks ?? []).map((item) => ({
      id: item.id,
      label: `${item.program.code} · S${item.semester} · ${item.academic_year.label}`,
      subtitle: item.regime === 'initial' ? 'Formation initiale' : 'Temps aménagé',
    })),
    groups: flattenGroupTree(data?.groups ?? [], (data?.annual_tracks ?? []).map((track) => track.id)).map(({ group }) => ({
      id: group.id,
      label: groupTitle(group.name, group.kind),
    })),
    modules: visibleModules.map((item) => {
      const trackLabels = (item.annual_tracks ?? [])
        .map((linked) => data?.annual_tracks.find((track) => track.id === linked.id))
        .filter((track): track is NonNullable<typeof track> => Boolean(track))
        .map((track) => trackLabel(track.program.code, track.semester));
      return {
        id: item.id,
        label: item.title,
        subtitle: moduleSubtitle({ code: item.code, trackLabels }),
      };
    }),
    staff: (data?.staff ?? []).map((item) => ({
      id: item.id,
      label: `${item.name} · ${item.email}`,
      subtitle: item.active ? 'Actif' : 'Inactif',
    })),
    rooms: (data?.rooms ?? []).map((item) => ({
      id: item.id,
      label: item.name,
      subtitle: `${roomTypeLabel(item.type)} · ${item.capacity} places`,
    })),
  };

  return (
    <div>
      <PageHeader
        title="Référentiels"
        countLabel={
          tab === 'groups'
            ? `${lists.groups.length} groupe${lists.groups.length > 1 ? 's' : ''}`
            : tab === 'modules'
              ? `${lists.modules.length} module${lists.modules.length > 1 ? 's' : ''}`
              : `${lists[tab].length} élément${lists[tab].length > 1 ? 's' : ''} · aperçu limité.`
        }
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

      {data && tab === 'groups' && (
        <div className="surface mt-6 rounded-2xl p-5">
          {(data.groups ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-slate-400">
              Aucun groupe.
            </p>
          ) : (
            <div className="space-y-5">
              {(data.annual_tracks ?? []).map((track) => {
                const rows = flattenGroupTree(
                  data.groups.filter((group) => group.annual_track_id === track.id),
                  [track.id],
                );
                if (rows.length === 0) return null;
                return (
                  <section key={track.id}>
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {trackLabel(track.program.code, track.semester)}
                      {track.regime === 'arranged' ? ' · Temps aménagé' : ' · Formation initiale'}
                    </h2>
                    <ul className="mt-2 divide-y divide-[var(--color-line)]">
                      {rows.map(({ group, depth }) => (
                        <li key={group.id}>
                          <div className="py-3 text-sm" style={{ paddingLeft: `${depth * 16}px` }}>
                            <p className="font-medium text-[var(--color-ink)]">{groupTitle(group.name, group.kind)}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {groupSubtitle({
                                kind: group.kind,
                                parentName: group.parent?.name,
                                size: group.size,
                                includeParent: depth === 0,
                              })}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {data && tab === 'modules' && (
        <label className="mt-6 block max-w-md space-y-1.5">
          <span className="text-sm font-medium text-[var(--color-ink-soft)]">Filière</span>
          <select
            className="min-w-0 w-full rounded-xl border border-[var(--color-line)] bg-white px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-sea)] focus:ring-2 focus:ring-[var(--color-sea)]/20"
            aria-label="Filière des modules"
            value={selectedModuleProgramId}
            onChange={(event) => setModuleProgramId(event.target.value ? Number(event.target.value) : '')}
          >
            {data.programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.code} · {program.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {data && tab !== 'groups' && (
        <div className="surface mt-6 rounded-2xl p-5">
          <CollapsibleList
            items={lists[tab]}
            limit={LIST_LIMIT}
            getKey={(item) => item.id}
            empty={tab === 'modules' ? 'Aucun module pour cette filière.' : 'Aucun élément.'}
            renderItem={(item) => (
              <div className="py-3 text-sm">
                <p className="font-medium text-[var(--color-ink)]">{item.label}</p>
                {item.subtitle ? <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p> : null}
              </div>
            )}
          />
        </div>
      )}
    </div>
  );
}
