import type { ReactNode } from 'react';

export function DataTable<T extends { id: string | number }>({ rows, columns, emptyMessage = 'Aucune donnée à afficher.' }: {
  rows: T[];
  columns: { key: string; label: string; render: (row: T) => ReactNode }[];
  emptyMessage?: string;
}) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">{emptyMessage}</p>;
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500">{columns.map((column) => <th key={column.key} className="px-3 py-2 font-medium">{column.label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row.id}>{columns.map((column) => <td key={column.key} className="px-3 py-2 text-slate-700">{column.render(row)}</td>)}</tr>)}</tbody></table></div>;
}

export function FormField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm font-medium text-slate-700">{label}{children}</label>;
}

export function StatusBadge({ active }: { active: boolean }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{active ? 'Actif' : 'Désactivé'}</span>;
}

export function ConfirmDialog({ open, title, message, busy, confirmLabel, onCancel, onConfirm }: {
  open: boolean;
  title: string;
  message: string;
  busy: boolean;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
      <h2 id="confirm-title" className="text-lg font-semibold text-slate-900">{title}</h2><p className="mt-2 text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Annuler</button><button type="button" disabled={busy} onClick={onConfirm} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{confirmLabel}</button></div>
    </section>
  </div>;
}
