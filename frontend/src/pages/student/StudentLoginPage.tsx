import { FormEvent, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { DEMO_STUDENT_CODE, STUDENT_EMAIL_DOMAIN } from '../../api/studentAuth';
import { useAuth } from '../../auth/AuthContext';
import Button from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Field';
import { hasRole } from '../../lib/roles';

export default function StudentLoginPage() {
  const { user, loading, requestStudentCode, loginWithStudentCode } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = useMemo(() => {
    const raw = params.get('next') || '/calendrier';
    return raw.startsWith('/') ? raw : '/calendrier';
  }, [params]);

  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [demoHint, setDemoHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && user) {
    const dest = hasRole(user, 'student') ? nextPath : '/calendrier';
    return <Navigate to={dest} replace />;
  }

  async function onRequestCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await requestStudentCode(email);
      setMessage(result.message);
      setDemoHint(Boolean(result.demo));
      setStep('code');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Envoi impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function onVerifyCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await loginWithStudentCode(email, code);
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vérification impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <Link to="/calendrier" className="mb-8 text-sm text-[var(--color-sea-deep)] hover:underline">
        ← Retour au calendrier
      </Link>

      <div className="surface-elevated rounded-3xl p-8">
        <div className="mb-6 flex items-center gap-3">
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
              step === 'email' ? 'bg-[var(--color-sea)] text-white' : 'bg-[var(--color-sea-light)] text-[var(--color-sea-deep)]'
            }`}
          >
            1
          </span>
          <div className="h-px flex-1 bg-[var(--color-line)]" />
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
              step === 'code' ? 'bg-[var(--color-sea)] text-white' : 'bg-[var(--color-sand-deep)] text-slate-500'
            }`}
          >
            2
          </span>
        </div>

        <p className="text-sm font-medium text-[var(--color-sea)]">Espace étudiant</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--color-ink)]">
          {step === 'email' ? 'Votre e-mail universitaire' : 'Code à usage unique'}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Aucun mot de passe de l’école n’est demandé ni stocké. Domaine requis : {STUDENT_EMAIL_DOMAIN}.
        </p>

        {step === 'email' ? (
          <form className="mt-8 space-y-4" onSubmit={onRequestCode}>
            <Field label="Adresse e-mail" hint={`Exemple : prenom.nom${STUDENT_EMAIL_DOMAIN}`}>
              <Input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={`prenom.nom${STUDENT_EMAIL_DOMAIN}`}
                required
              />
            </Field>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p>}
            <Button type="submit" disabled={busy || loading} className="w-full">
              {busy ? 'Envoi…' : 'Recevoir un code'}
            </Button>
          </form>
        ) : (
          <form className="mt-8 space-y-4" onSubmit={onVerifyCode}>
            {message && (
              <p className="rounded-xl bg-[var(--color-sea-light)] px-3 py-2 text-sm text-[var(--color-sea-deep)]">
                {message}
              </p>
            )}
            {demoHint && (
              <p className="rounded-xl border border-dashed border-[var(--color-line)] bg-white/70 px-3 py-2 text-xs text-slate-500">
                Mode démonstration (API absente) — code : <strong>{DEMO_STUDENT_CODE}</strong>
              </p>
            )}
            <Field label="Code reçu par e-mail">
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6 chiffres"
                required
                minLength={6}
                maxLength={6}
              />
            </Field>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</p>}
            <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
              {busy ? 'Vérification…' : 'Valider et accéder'}
            </Button>
            <button
              type="button"
              className="w-full text-sm text-slate-500 hover:text-[var(--color-ink)]"
              onClick={() => {
                setStep('email');
                setCode('');
                setError(null);
                setMessage(null);
                setDemoHint(false);
              }}
            >
              Modifier l’adresse e-mail
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
