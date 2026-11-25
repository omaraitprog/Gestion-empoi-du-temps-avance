type Props = {
  tone?: 'error' | 'success' | 'info';
  children: React.ReactNode;
};

const tones = {
  error: 'bg-red-50 text-red-700 border-red-100',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  info: 'bg-sky-50 text-sky-700 border-sky-100',
};

export default function Alert({ tone = 'info', children }: Props) {
  return (
    <div className={`rounded-lg border px-3 py-2 text-sm ${tones[tone]}`}>{children}</div>
  );
}
