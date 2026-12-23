export type HierarchicalGroup = {
  id: number;
  name: string;
  parent_id: number | null;
  annual_track_id: number;
};

export function flattenGroupTree<T extends HierarchicalGroup>(
  groups: T[],
  trackIds: number[] = [],
): { group: T; depth: number }[] {
  const children = new Map<string, T[]>();
  const key = (trackId: number, parentId: number | null) => `${trackId}:${parentId ?? 'root'}`;

  for (const group of groups) {
    const mapKey = key(group.annual_track_id, group.parent_id);
    const siblings = children.get(mapKey) ?? [];
    siblings.push(group);
    children.set(mapKey, siblings);
  }

  for (const siblings of children.values()) {
    siblings.sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
  }

  const ordered: { group: T; depth: number }[] = [];
  const seen = new Set<number>();

  const walk = (trackId: number, parentId: number | null, depth: number) => {
    for (const group of children.get(key(trackId, parentId)) ?? []) {
      if (seen.has(group.id)) continue;
      seen.add(group.id);
      ordered.push({ group, depth });
      walk(trackId, group.id, depth + 1);
    }
  };

  const tracks = [...new Set([...trackIds, ...groups.map((group) => group.annual_track_id)])];
  for (const trackId of tracks) {
    walk(trackId, null, 0);
  }

  for (const group of groups) {
    if (!seen.has(group.id)) {
      ordered.push({ group, depth: 0 });
    }
  }

  return ordered;
}

export function groupTitle(name: string, kind: string): string {
  if ((kind === 'td' || kind === 'tp') && !/^groupe\b/i.test(name)) {
    return `Groupe ${name}`;
  }
  return name;
}
