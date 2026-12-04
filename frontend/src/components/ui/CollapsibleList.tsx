import { useState } from 'react';

type Props<T> = {
  items: T[];
  limit?: number;
  empty?: string;
  renderItem: (item: T, index: number) => React.ReactNode;
  getKey: (item: T) => string | number;
};

/** Affiche un aperçu tronqué, avec bouton pour déplier tous les éléments. */
export default function CollapsibleList<T>({
  items,
  limit = 4,
  empty = 'Aucun élément.',
  renderItem,
  getKey,
}: Props<T>) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, limit);
  const hiddenCount = Math.max(0, items.length - limit);

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-slate-400">
        {empty}
      </p>
    );
  }

  return (
    <div>
      <ul className="divide-y divide-[var(--color-line)]">{visible.map((item, index) => (
        <li key={getKey(item)}>{renderItem(item, index)}</li>
      ))}</ul>
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-3 w-full rounded-xl border border-[var(--color-line)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--color-sea)] transition hover:bg-[var(--color-sea-light)]"
        >
          {expanded ? 'Réduire' : `Voir tout (${items.length})`}
        </button>
      )}
    </div>
  );
}
