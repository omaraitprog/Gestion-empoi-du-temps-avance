import { FormEvent, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { SEED_ACCOUNTS } from '../api/staffAuth';
import { useAuth } from '../auth/AuthContext';
import { primaryWorkspace } from '../lib/roles';
import Button from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={primaryWorkspace(user)} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
    } catch {
      setError('Identifiants invalides. Vérifiez e-mail et mot de passe.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-[var(--color-sea)]/15 blur-3xl" />
        <div className="absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-[var(--color-coral)]/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <Link to="/calendrier" className="mb-6 inline-block text-sm text-[var(--color-sea-deep)] hover:underline">
          ← Emplois du temps publics
        </Link>
        <div className="surface-elevated rounded-3xl p-8">
          <p className="font-display text-2xl font-semibold text-[var(--color-ink)]">EST Agadir</p>
          <h1 className="mt-2 text-xl font-semibold text-[var(--color-ink-soft)]">Connexion personnel</h1>
          <p className="mt-2 text-sm text-slate-500">
            Enseignants, coordinateurs et administrateurs. Mot de passe local provisoire (hypothèse H7) —
            jamais le mot de passe de l’école.
          </p>

          <form className="mt-8 space-y-4" onSubmit={onSubmit}>
            <Field label="Adresse e-mail" hint="Domaine personnel : @uiz.ac.ma">
              <Input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prenom.nom@uiz.ac.ma"
                required
              />
            </Field>
            <Field label="Mot de passe">
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>

          <div className="mt-5 space-y-1 rounded-xl border border-dashed border-[var(--color-line)] bg-white/70 px-3 py-2 text-xs text-slate-500">
            <p className="font-medium text-slate-600">Comptes seed (local) — détails dans docs/DEMO.md</p>
            <p>
              Admin : <strong>{SEED_ACCOUNTS.admin.email}</strong> / <strong>{SEED_ACCOUNTS.admin.password}</strong>
            </p>
            <p>
              Coordinateur : <strong>{SEED_ACCOUNTS.coordinator.email}</strong> /{' '}
              <strong>{SEED_ACCOUNTS.coordinator.password}</strong>
            </p>
            <p>
              Enseignant : <strong>{SEED_ACCOUNTS.teacher.email}</strong> /{' '}
              <strong>{SEED_ACCOUNTS.teacher.password}</strong>
            </p>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            Étudiant ?{' '}
            <Link to="/connexion-etudiant" className="font-medium text-[var(--color-sea-deep)] hover:underline">
              Connexion par code
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
