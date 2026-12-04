type Tab<T extends string> = {
  id: T;
  label: string;
};

type Props<T extends string> = {
  tabs: Tab<T>[];
  value: T;
  onChange: (id: T) => void;
  trailing?: React.ReactNode;
};

export default function FilterTabs<T extends string>({ tabs, value, onChange, trailing }: Props<T>) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-line)]">
      <div className="flex flex-wrap gap-6" role="tablist">
        {tabs.map((tab) => {
          const active = tab.id === value;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`relative pb-3 text-sm transition ${
                active
                  ? 'font-semibold text-[var(--color-sea)]'
                  : 'font-medium text-slate-400 hover:text-slate-600'
              }`}
            >
              {tab.label}
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--color-sea)]" />
              )}
            </button>
          );
        })}
      </div>
      {trailing ? <div className="pb-3">{trailing}</div> : null}
    </div>
  );
}
