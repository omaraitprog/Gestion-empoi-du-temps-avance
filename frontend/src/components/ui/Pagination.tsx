type Props = {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
};

export default function Pagination({ page, pageCount, total, pageSize, onChange }: Props) {
  if (total === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).slice(
    Math.max(0, page - 3),
    Math.max(0, page - 3) + 5,
  );

  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-400">
        Affichage {String(from).padStart(2, '0')}-{String(to).padStart(2, '0')} sur {total}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Page précédente"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-[var(--color-sea)] disabled:opacity-40"
        >
          ‹
        </button>
        {pages.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition ${
              n === page
                ? 'bg-[var(--color-sea)] text-white shadow-md shadow-[var(--color-sea)]/30'
                : 'text-slate-500 hover:bg-white hover:text-[var(--color-sea)]'
            }`}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          aria-label="Page suivante"
          disabled={page >= pageCount}
          onClick={() => onChange(page + 1)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-[var(--color-sea)] disabled:opacity-40"
        >
          ›
        </button>
      </div>
    </div>
  );
}
