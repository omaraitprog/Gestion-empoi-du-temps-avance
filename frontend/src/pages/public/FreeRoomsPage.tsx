import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Field';
import DataTable from '../../components/ui/DataTable';
import StatusDot from '../../components/ui/StatusDot';

type FreeRoomPayload = {
  date: string;
  start: string;
  end: string;
  free: RoomRow[];
  occupied: (RoomRow & {
    busy_with: { module: string; program: string; start: string; end: string }[];
  })[];
};

type RoomRow = {
  id: string;
  name: string;
  building: string | null;
  capacity: number | null;
  type: string;
};

type TableRow = RoomRow & {
  status: 'Libre' | 'Occupée';
  detail: string;
};

const ROOM_TYPES = [
  { value: '', label: 'Tous les types' },
  { value: 'amphi', label: 'Amphi' },
  { value: 'classroom', label: 'Salle' },
  { value: 'computer', label: 'Informatique' },
  { value: 'lab', label: 'Laboratoire' },
];

function todayLocal() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function FreeRoomsPage() {
  const [date, setDate] = useState(todayLocal());
  const [start, setStart] = useState('08:30');
  const [end, setEnd] = useState('10:15');
  const [minCapacity, setMinCapacity] = useState('');
  const [type, setType] = useState('');
  const [submitted, setSubmitted] = useState({
    date: todayLocal(),
    start: '08:30',
    end: '10:15',
    min_capacity: '',
    type: '',
  });

  const query = useQuery({
    queryKey: ['free-rooms', submitted],
    queryFn: async () => {
      const params = new URLSearchParams({
        date: submitted.date,
        start: submitted.start,
        end: submitted.end,
      });
      if (submitted.min_capacity) params.set('min_capacity', submitted.min_capacity);
      if (submitted.type) params.set('type', submitted.type);
      return (await api.get<FreeRoomPayload>(`/api/rooms/free?${params}`)).data;
    },
  });

  const rows = useMemo<TableRow[]>(() => {
    if (!query.data) return [];
    return [
      ...query.data.free.map((room) => ({ ...room, status: 'Libre' as const, detail: '—' })),
      ...query.data.occupied.map((room) => ({
        ...room,
        status: 'Occupée' as const,
        detail: room.busy_with
          .map((b) => `${b.program} · ${b.module} (${b.start}–${b.end})`)
          .join(' ; '),
      })),
    ];
  }, [query.data]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="Salles libres"
        description="Recherche les salles disponibles sur un créneau, d’après les emplois du temps publiés."
      />

      <form
        className="grid gap-4 rounded-2xl border border-[var(--color-line)] bg-white/80 p-4 sm:grid-cols-2 lg:grid-cols-6"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted({
            date,
            start,
            end,
            min_capacity: minCapacity,
            type,
          });
        }}
      >
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Début">
          <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
        </Field>
        <Field label="Fin">
          <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </Field>
        <Field label="Capacité min.">
          <Input
            type="number"
            min={1}
            placeholder="Ex. 30"
            value={minCapacity}
            onChange={(e) => setMinCapacity(e.target.value)}
          />
        </Field>
        <Field label="Type">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            {ROOM_TYPES.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end">
          <Button type="submit" className="w-full">
            Rechercher
          </Button>
        </div>
      </form>

      {query.isError && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Impossible de charger les salles. Vérifiez le créneau saisi.
        </p>
      )}

      {query.isLoading && <p className="text-sm text-slate-500">Recherche en cours…</p>}

      {query.data && (
        <>
          <p className="text-sm text-slate-500">
            {query.data.free.length} libre{query.data.free.length > 1 ? 's' : ''} ·{' '}
            {query.data.occupied.length} occupée{query.data.occupied.length > 1 ? 's' : ''} pour le{' '}
            {query.data.date} ({query.data.start}–{query.data.end})
          </p>
          <DataTable
            rows={rows}
            empty="Aucune salle ne correspond aux filtres."
            columns={[
              {
                key: 'name',
                header: 'Salle',
                render: (row, active) => (
                  <p className={`font-medium ${active ? 'text-white' : 'text-[var(--color-ink)]'}`}>{row.name}</p>
                ),
              },
              {
                key: 'building',
                header: 'Bâtiment',
                render: (row, active) => (
                  <p className={active ? 'text-white/80' : 'text-slate-600'}>{row.building ?? '—'}</p>
                ),
              },
              {
                key: 'capacity',
                header: 'Capacité',
                render: (row, active) => (
                  <p className={active ? 'text-white/80' : 'text-slate-600'}>{row.capacity ?? '—'}</p>
                ),
              },
              {
                key: 'type',
                header: 'Type',
                render: (row, active) => (
                  <p className={active ? 'text-white/80' : 'text-slate-600'}>{row.type}</p>
                ),
              },
              {
                key: 'status',
                header: 'État',
                render: (row, active) => (
                  <StatusDot
                    label={row.status}
                    tone={row.status === 'Libre' ? 'ok' : 'pending'}
                    inverted={active}
                  />
                ),
              },
              {
                key: 'detail',
                header: 'Occupation',
                render: (row, active) => (
                  <p className={`text-sm ${active ? 'text-white/80' : 'text-slate-500'}`}>{row.detail}</p>
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
