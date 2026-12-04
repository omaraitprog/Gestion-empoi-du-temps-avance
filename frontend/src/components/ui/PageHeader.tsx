type Props = {
  title: string;
  countLabel?: string;
  description?: string;
  actions?: React.ReactNode;
};

export default function PageHeader({ title, countLabel, description, actions }: Props) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-[2rem]">{title}</h1>
        {countLabel ? (
          <p className="mt-1 text-sm text-slate-400">{countLabel}</p>
        ) : description ? (
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{description}</p>
        ) : null}
        {countLabel && description ? (
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
