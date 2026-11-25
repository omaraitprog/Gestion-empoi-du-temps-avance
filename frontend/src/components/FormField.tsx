type Props = {
  label: string;
  error?: string;
  children: React.ReactNode;
};

export default function FormField({ label, error, children }: Props) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      {children}
      {error && <span className="block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 outline-none ring-sky-500 focus:ring-2';
