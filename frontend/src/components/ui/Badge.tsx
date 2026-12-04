type Tone = 'neutral' | 'sea' | 'warn' | 'danger' | 'success';

const tones: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-600',
  sea: 'bg-[var(--color-sea-light)] text-[var(--color-sea-deep)]',
  warn: 'bg-orange-50 text-[var(--color-status-pending)]',
  danger: 'bg-red-50 text-red-600',
  success: 'bg-emerald-50 text-emerald-600',
};

export default function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}
