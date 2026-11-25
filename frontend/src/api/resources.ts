import api from './client';

export type Paginated<T> = {
  data: T[];
  meta?: {
    current_page: number;
    last_page: number;
    total: number;
  };
};

export async function listResource<T>(
  path: string,
  params?: Record<string, string | number | undefined>,
): Promise<Paginated<T>> {
  const { data } = await api.get(path, { params });
  return data;
}

export async function getResource<T>(path: string, id: number | string): Promise<T> {
  const { data } = await api.get(`${path}/${id}`);
  return data.data ?? data;
}

export async function createResource<T>(path: string, payload: unknown): Promise<T> {
  const { data } = await api.post(path, payload);
  return data.data ?? data;
}

export async function updateResource<T>(
  path: string,
  id: number | string,
  payload: unknown,
): Promise<T> {
  const { data } = await api.put(`${path}/${id}`, payload);
  return data.data ?? data;
}

export async function deleteResource(path: string, id: number | string): Promise<void> {
  await api.delete(`${path}/${id}`);
}

export async function importCsv(
  path: string,
  file: File,
): Promise<{ created: number; errors: { line: number; message: string }[] }> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post(path, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
