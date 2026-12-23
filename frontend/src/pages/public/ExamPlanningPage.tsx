import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/client';
import Badge from '../../components/ui/Badge';
import { Field, Select } from '../../components/ui/Field';
import { useAuth } from '../../auth/AuthContext';
import { hasRole } from '../../lib/roles';
import StudentOfferingBinder from '../../components/StudentOfferingBinder';

type Offering = {
  id: string;
  code: string;
  name: string;
  semester: number;
};

type ApiPeriod = {
  id: string;
  type: 'ds' | 'retake' | 'defense' | string;
  label: string;
  start_date: string;
  end_date: string;
  department: string | null;
};

type ApiExam = {
  id: string;
  category: string;
  module: string;
  date: string | null;
  start: string;
  end: string;
  room: string | null;
  teachers: string[];
  groups: string[];
  program: string;
  offering_id: string;
};

function periodTone(type: string): 'warn' | 'sea' | 'neutral' {
  if (type === 'ds') return 'warn';
  if (type === 'retake') return 'sea';
  return 'neutral';
}

function periodLabel(type: string): string {
  if (type === 'ds') return 'DS';
  if (type === 'retake') return 'Rattrapage';
  if (type === 'defense') return 'Soutenance';
  return type;
}

export default function ExamPlanningPage() {
  const { user } = useAuth();
  const isStudent = hasRole(user, 'student');
  const studentOfferingId = user?.student_offering?.id ?? '';
  const [offeringId, setOfferingId] = useState('');
  const lockedOfferingId = isStudent ? studentOfferingId : offeringId;

  const offerings = useQuery({
    queryKey: ['public-offerings'],
    queryFn: async () => (await api.get<{ data: Offering[] }>('/api/public/offerings')).data.data,
  });

  const exams = useQuery({
    queryKey: ['public-exams', lockedOfferingId],
    enabled: !isStudent || Boolean(studentOfferingId),
    queryFn: async () => {
      const params = lockedOfferingId ? `?offering=${encodeURIComponent(lockedOfferingId)}` : '';
      return (await api.get<{ periods: ApiPeriod[]; exams: ApiExam[] }>(`/api/public/exams${params}`)).data;
    },
  });

  const periods = exams.data?.periods ?? [];
  const sessions = exams.data?.exams ?? [];
  const offeringOptions = useMemo(() => offerings.data ?? [], [offerings.data]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        Pendant les semaines de DS et de rattrapages, les cours habituels des filières concernées sont suspendus.
      </div>
      <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-sea)]">Évaluations</p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-[var(--color-ink)]">Planning des DS</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Consultez les périodes officielles et le planning des contrôles par parcours (versions publiées uniquement).
      </p>

      {isStudent && offerings.data && !studentOfferingId ? (
        <StudentOfferingBinder offerings={offerings.data} />
      ) : (
      <div className="mt-6 max-w-sm">
        <Field label="Parcours">
          {isStudent ? (
            <p className="rounded-xl border border-[var(--color-line)] bg-[var(--color-foam)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)]">
              {offeringOptions.find((item) => item.id === studentOfferingId)?.code ?? user?.student_offering?.code ?? 'Filière enregistrée'}
              {user?.student_offering?.semester ? ` · S${user.student_offering.semester}` : ''}
            </p>
          ) : (
          <Select
            value={offeringId}
            onChange={(e) => setOfferingId(e.target.value)}
            disabled={offerings.isPending}
          >
            <option value="">Tous les parcours</option>
            {offeringOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · S{item.semester} — {item.name}
              </option>
            ))}
          </Select>
          )}
        </Field>
      </div>
      )}

      {exams.isPending && <p className="mt-6 text-sm text-slate-500">Chargement du planning…</p>}
      {exams.isError && (
        <p className="mt-6 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          Impossible de charger le planning des DS. Vérifiez que l’API est démarrée.
        </p>
      )}

      {!exams.isPending && !exams.isError && (
        <>
          <section className="mt-8 grid gap-4 sm:grid-cols-3">
            {periods.length === 0 && (
              <p className="text-sm text-slate-500 sm:col-span-3">Aucune période DS / rattrapage / soutenance.</p>
            )}
            {periods.map((period) => (
              <article key={period.id} className="surface rounded-2xl p-4">
                <Badge tone={periodTone(period.type)}>{periodLabel(period.type)}</Badge>
                <h2 className="mt-3 font-medium">{period.label}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {period.start_date} → {period.end_date}
                </p>
                <p className="mt-2 text-xs uppercase tracking-wide text-slate-400">
                  {period.department ?? 'École'}
                </p>
              </article>
            ))}
          </section>

          <section className="surface-elevated mt-8 overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-4">
              <h2 className="font-semibold">Séances de DS</h2>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm"
              >
                Imprimer
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--color-sand)]/80 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Module</th>
                    <th className="px-5 py-3">Parcours</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Horaire</th>
                    <th className="px-5 py-3">Salle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-line)]">
                  {sessions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-slate-500">
                        Aucune séance DS ou rattrapage publiée pour ce filtre.
                      </td>
                    </tr>
                  )}
                  {sessions.map((exam) => (
                    <tr key={exam.id} className="bg-white/70">
                      <td className="px-5 py-3 font-medium">{exam.module}</td>
                      <td className="px-5 py-3">{exam.program}</td>
                      <td className="px-5 py-3">{exam.date ?? '—'}</td>
                      <td className="px-5 py-3">
                        {exam.start}–{exam.end}
                      </td>
                      <td className="px-5 py-3">{exam.room ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
