import Badge from '../../components/ui/Badge';
import { demoExamSessions, demoPeriods } from '../../data/demo';

export default function ExamPlanningPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        Pendant les semaines de DS et de rattrapages, les cours habituels des filières concernées sont suspendus.
      </div>
      <p className="text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-sea)]">Évaluations</p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-[var(--color-ink)]">Planning des DS</h1>
      <p className="mt-3 max-w-2xl text-slate-600">Consultez les périodes officielles et le planning des contrôles par parcours.</p>
      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {demoPeriods.map((period) => (
          <article key={period.id} className="surface rounded-2xl p-4">
            <Badge tone={period.type === 'ds' ? 'warn' : period.type === 'retake' ? 'sea' : 'neutral'}>
              {period.type === 'ds' ? 'DS' : period.type === 'retake' ? 'Rattrapage' : 'Soutenance'}
            </Badge>
            <h2 className="mt-3 font-medium">{period.label}</h2>
            <p className="mt-1 text-sm text-slate-500">{period.start} → {period.end}</p>
            <p className="mt-2 text-xs uppercase tracking-wide text-slate-400">{period.scope}</p>
          </article>
        ))}
      </section>
      <section className="surface-elevated mt-8 overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--color-line)] px-5 py-4">
          <h2 className="font-semibold">Séances de DS</h2>
          <button type="button" onClick={() => window.print()} className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-1.5 text-sm">Imprimer</button>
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
              {demoExamSessions.map((exam) => (
                <tr key={exam.id} className="bg-white/70">
                  <td className="px-5 py-3 font-medium">{exam.module}</td>
                  <td className="px-5 py-3">{exam.program}</td>
                  <td className="px-5 py-3">{exam.date}</td>
                  <td className="px-5 py-3">{exam.start}–{exam.end}</td>
                  <td className="px-5 py-3">{exam.room}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
