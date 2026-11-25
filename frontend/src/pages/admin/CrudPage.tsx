import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  createResource,
  deleteResource,
  importCsv,
  listResource,
  updateResource,
} from '../../api/resources';
import { useCanWrite } from '../../auth/AdminRoute';
import Alert from '../../components/Alert';
import ConfirmDialog from '../../components/ConfirmDialog';
import DataTable from '../../components/DataTable';
import FormField, { inputClass } from '../../components/FormField';
import PageHeader from '../../components/PageHeader';
import { getResource, type FieldConfig } from './resourceConfig';

type Row = { id: number | string } & Record<string, any>;

function emptyValues(fields: FieldConfig[]): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of fields) {
    values[field.name] = field.type === 'checkbox' ? false : '';
  }
  return values;
}

function toPayload(fields: FieldConfig[], values: Record<string, unknown>, isEdit: boolean) {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    let value = values[field.name];
    if (field.type === 'password' && isEdit && (!value || value === '')) {
      continue;
    }
    if (field.type === 'number' || field.name.endsWith('_id') || field.name === 'numero') {
      if (value === '' || value === null || value === undefined) {
        payload[field.name] = null;
      } else {
        payload[field.name] = Number(value);
      }
      continue;
    }
    if (field.type === 'checkbox') {
      payload[field.name] = Boolean(value);
      continue;
    }
    payload[field.name] = value;
  }
  return payload;
}

export default function CrudPage() {
  const { resourceKey = '' } = useParams();
  const config = getResource(resourceKey);
  const canWrite = useCanWrite();
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: [config?.key, 'list'],
    enabled: Boolean(config),
    queryFn: () => listResource<Row>(config!.path, { per_page: 100 }),
  });

  const optionQueries = useQuery({
    queryKey: [config?.key, 'options'],
    enabled: Boolean(config),
    queryFn: async () => {
      const map: Record<string, Row[]> = {};
      const sources = [...new Set(config!.fields.filter((f) => f.optionsFrom).map((f) => f.optionsFrom!))];
      await Promise.all(
        sources.map(async (path) => {
          const res = await listResource<Row>(path, { per_page: 100 });
          map[path] = res.data;
        }),
      );
      return map;
    },
  });

  useEffect(() => {
    if (!config) return;
    setFormOpen(false);
    setEditing(null);
    setValues(emptyValues(config.fields));
    setFormError(null);
    setImportMessage(null);
  }, [config?.key]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!config) return;
      const payload = toPayload(config.fields, values, Boolean(editing));
      if (editing) {
        return updateResource(config.path, editing.id, payload);
      }
      return createResource(config.path, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [config?.key] });
      setFormOpen(false);
      setEditing(null);
      setFormError(null);
    },
    onError: (err: any) => {
      const message =
        err?.response?.data?.message ||
        Object.values(err?.response?.data?.errors ?? {})
          .flat()
          .join(' ') ||
        'Enregistrement impossible.';
      setFormError(String(message));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      if (!config) return;
      await deleteResource(config.path, id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [config?.key] });
      setDeleteId(null);
    },
  });

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!config?.importPath) throw new Error('Import non disponible');
      return importCsv(config.importPath, file);
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: [config?.key] });
      setImportMessage(
        `${result.created} créé(s)` +
          (result.errors.length ? `, ${result.errors.length} erreur(s)` : ''),
      );
    },
    onError: () => setImportMessage('Import échoué.'),
  });

  const columns = useMemo(() => {
    if (!config) return [];
    const cols = [...config.columns];
    if (canWrite) {
      cols.push({
        key: 'actions',
        header: 'Actions',
        render: (row) => (
          <div className="flex gap-2">
            <button
              type="button"
              className="text-sky-700 hover:underline"
              onClick={() => openEdit(row as Row)}
            >
              Modifier
            </button>
            <button
              type="button"
              className="text-red-600 hover:underline"
              onClick={() => setDeleteId(Number(row.id))}
            >
              Supprimer
            </button>
          </div>
        ),
      });
    }
    return cols;
  }, [config, canWrite]);

  if (!config) {
    return <Alert tone="error">Ressource inconnue.</Alert>;
  }

  function openCreate() {
    if (!config) return;
    setEditing(null);
    setValues(emptyValues(config.fields));
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(row: Row) {
    if (!config) return;
    const next = emptyValues(config.fields);
    for (const field of config.fields) {
      if (field.type === 'password') {
        next[field.name] = '';
        continue;
      }
      if (field.name === 'name' || field.name === 'email') {
        next[field.name] = row.user?.[field.name] ?? row[field.name] ?? '';
        continue;
      }
      const raw = row[field.name];
      next[field.name] = raw === null || raw === undefined ? '' : String(raw === true || raw === false ? raw : raw);
      if (field.type === 'checkbox') {
        next[field.name] = Boolean(raw);
      }
    }
    setEditing(row);
    setValues(next);
    setFormError(null);
    setFormOpen(true);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    saveMutation.mutate();
  }

  function renderField(field: FieldConfig) {
    const value = values[field.name];
    if (field.type === 'checkbox') {
      return (
        <FormField key={field.name} label={field.label}>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.checked }))}
            className="h-4 w-4"
          />
        </FormField>
      );
    }

    if (field.type === 'select') {
      const options =
        field.options ??
        (field.optionsFrom
          ? (optionQueries.data?.[field.optionsFrom] ?? []).map((item) => ({
              value: String(item.id),
              label: field.optionLabel?.(item) ?? String(item.id),
            }))
          : []);

      return (
        <FormField key={field.name} label={field.label}>
          <select
            className={inputClass}
            required={field.required && !editing}
            value={value === null || value === undefined ? '' : String(value)}
            onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
          >
            <option value="">—</option>
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </FormField>
      );
    }

    return (
      <FormField key={field.name} label={field.label}>
        <input
          className={inputClass}
          type={field.type}
          required={field.required && !(editing && field.type === 'password')}
          placeholder={field.placeholder}
          value={value === null || value === undefined ? '' : String(value)}
          onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
        />
      </FormField>
    );
  }

  return (
    <div>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={
          canWrite ? (
            <>
              {config.importPath && (
                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50">
                  Importer CSV
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) importMutation.mutate(file);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
              <button
                type="button"
                onClick={openCreate}
                className="rounded-lg bg-sky-700 px-3 py-2 text-sm font-medium text-white hover:bg-sky-800"
              >
                Ajouter
              </button>
            </>
          ) : undefined
        }
      />

      {!canWrite && (
        <div className="mb-4">
          <Alert>Lecture seule (rôle directeur).</Alert>
        </div>
      )}

      {config.importHint && canWrite && (
        <p className="mb-3 text-xs text-slate-500">{config.importHint}</p>
      )}
      {importMessage && (
        <div className="mb-3">
          <Alert tone="success">{importMessage}</Alert>
        </div>
      )}

      {listQuery.isLoading && <p className="text-sm text-slate-500">Chargement…</p>}
      {listQuery.isError && <Alert tone="error">Impossible de charger les données.</Alert>}
      {listQuery.data && (
        <DataTable columns={columns} rows={listQuery.data.data} emptyMessage="Aucune donnée." />
      )}

      {formOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={onSubmit}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold text-slate-900">
              {editing ? 'Modifier' : 'Créer'} — {config.title}
            </h2>
            <div className="mt-4 space-y-3">
              {config.fields.map((field) => {
                if (field.type === 'password' && editing) {
                  return (
                    <FormField key={field.name} label={`${field.label} (laisser vide pour conserver)`}>
                      <input
                        className={inputClass}
                        type="password"
                        value={String(values[field.name] ?? '')}
                        onChange={(e) =>
                          setValues((v) => ({ ...v, [field.name]: e.target.value }))
                        }
                      />
                    </FormField>
                  );
                }
                return renderField(field);
              })}
            </div>
            {formError && (
              <div className="mt-3">
                <Alert tone="error">{formError}</Alert>
              </div>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                onClick={() => setFormOpen(false)}
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="rounded-lg bg-sky-700 px-3 py-2 text-sm text-white hover:bg-sky-800 disabled:opacity-60"
              >
                {saveMutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Confirmer la suppression"
        message="Cette action est irréversible."
        onCancel={() => setDeleteId(null)}
        onConfirm={() => deleteId !== null && deleteMutation.mutate(deleteId)}
      />
    </div>
  );
}
