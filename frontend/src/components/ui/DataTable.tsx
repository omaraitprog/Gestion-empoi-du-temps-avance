type Column<T> = {
  key: string;
  header: string;
  className?: string;
  render: (row: T, active: boolean) => React.ReactNode;
};

type Props<T extends { id: string | number }> = {
  columns: Column<T>[];
  rows: T[];
  selectedId?: string | number | null;
  onSelect?: (row: T) => void;
  empty?: string;
};

export default function DataTable<T extends { id: string | number }>({
  columns,
  rows,
  selectedId = null,
  onSelect,
  empty = 'Aucun élément.',
}: Props<T>) {
  return (
    <div className="mt-5">
      <div
        className="mb-3 hidden gap-4 px-5 text-xs font-semibold uppercase tracking-wide text-slate-400 lg:grid"
        style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
      >
        {columns.map((col) => (
          <div key={col.key} className={col.className}>
            {col.header}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-white/60 px-4 py-12 text-center text-sm text-slate-400">
            {empty}
          </div>
        )}
        {rows.map((row) => {
          const active = selectedId != null && row.id === selectedId;
          return (
            <div
              key={row.id}
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              onClick={() => onSelect?.(row)}
              onKeyDown={(e) => {
                if (!onSelect) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(row);
                }
              }}
              className={`data-row px-5 py-4 ${active ? 'data-row-active' : ''} ${onSelect ? 'cursor-pointer' : ''}`}
            >
              <div className="grid grid-cols-1 gap-3 lg:hidden">
                {columns.map((col) => (
                  <div key={col.key} className={`${col.className ?? ''} min-w-0`}>
                    <p
                      className={`mb-1 text-[10px] font-semibold uppercase tracking-wide ${
                        active ? 'text-white/50' : 'text-slate-400'
                      }`}
                    >
                      {col.header}
                    </p>
                    {col.render(row, active)}
                  </div>
                ))}
              </div>
              <div
                className="hidden items-center gap-4 lg:grid"
                style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
              >
                {columns.map((col) => (
                  <div key={col.key} className={`${col.className ?? ''} min-w-0`}>
                    {col.render(row, active)}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
