import { Link } from 'react-router-dom';
import { useCanWrite } from '../../auth/AdminRoute';
import PageHeader from '../../components/PageHeader';
import { resources } from './resourceConfig';

export default function AdminHome() {
  const canWrite = useCanWrite();

  return (
    <div>
      <PageHeader
        title="Espace administration"
        description={
          canWrite
            ? 'Saisissez la hiérarchie académique et les ressources sans toucher à la base.'
            : 'Consultation en lecture seule.'
        }
      />

      <div className="mb-6 rounded-2xl border border-sky-100 bg-sky-50/80 p-5 text-sm text-sky-950">
        <p className="font-medium">Parcours recommandé pour une filière complète</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sky-900/90">
          <li>Année universitaire active</li>
          <li>Faculté → Département → Filière → Niveaux → Groupes</li>
          <li>Semestre → Modules → Charges (cours/TD/TP)</li>
          <li>Salles, enseignants, affectations, étudiants</li>
          <li>Créneaux (déjà seedés) et jours bloqués</li>
        </ol>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {resources.map((resource) => (
          <Link
            key={resource.key}
            to={`/admin/${resource.key}`}
            className="rounded-xl border border-slate-200 bg-white/90 p-4 shadow-sm transition hover:border-sky-200 hover:shadow"
          >
            <h2 className="font-medium text-slate-900">{resource.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{resource.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
