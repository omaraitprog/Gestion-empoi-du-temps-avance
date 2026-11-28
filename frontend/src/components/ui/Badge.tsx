type Tone = 'neutral' | 'sea' | 'warn' | 'danger' | 'success';

const tones: Record<Tone, string> = {
  neutral: 'bg-[var(--color-sand-deep)] text-[var(--color-ink-soft)]',
  sea: 'bg-[var(--color-sea-light)] text-[var(--color-sea-deep)]',
  warn: 'bg-amber-50 text-amber-900',
  danger: 'bg-red-50 text-red-800',
  success: 'bg-emerald-50 text-emerald-800',
};

export default function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}
