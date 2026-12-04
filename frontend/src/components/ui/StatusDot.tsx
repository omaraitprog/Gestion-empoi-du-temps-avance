type Tone = 'pending' | 'ok' | 'muted' | 'warn' | 'danger';

const tones: Record<Tone, string> = {
  pending: 'bg-[var(--color-status-pending)] text-[var(--color-status-pending)]',
  ok: 'bg-[var(--color-status-ok)] text-[var(--color-status-ok)]',
  muted: 'bg-[var(--color-status-muted)] text-slate-400',
  warn: 'bg-amber-500 text-amber-600',
  danger: 'bg-red-500 text-red-600',
};

export default function StatusDot({
  label,
  tone = 'muted',
  inverted = false,
}: {
  label: string;
  tone?: Tone;
  inverted?: boolean;
}) {
  const color = tones[tone];
  return (
    <span
      className={`inline-flex items-center gap-2 text-sm font-medium ${
        inverted ? 'text-white/90' : color.split(' ')[1]
      }`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${color.split(' ')[0]} ${inverted ? '!bg-white' : ''}`} />
      {label}
    </span>
  );
}
