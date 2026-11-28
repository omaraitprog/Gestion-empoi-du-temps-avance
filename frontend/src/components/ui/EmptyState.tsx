export default function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-white/50 px-6 py-12 text-center">
      <p className="font-medium text-[var(--color-ink)]">{title}</p>
      {description && <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{description}</p>}
    </div>
  );
}
