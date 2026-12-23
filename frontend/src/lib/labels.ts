export function groupKindLabel(kind: string): string {
  return (
    {
      promotion: 'Promotion',
      section: 'Section',
      td: 'Groupe de TD',
      tp: 'Groupe de TP',
    } as Record<string, string>
  )[kind] ?? kind;
}

export function roomTypeLabel(type: string): string {
  return (
    {
      amphi: 'Amphithéâtre',
      classroom: 'Salle de cours',
      computer: 'Salle informatique',
      lab: 'Laboratoire',
    } as Record<string, string>
  )[type] ?? type;
}

export function groupSubtitle(options: {
  kind: string;
  parentName?: string | null;
  size: number | null;
  includeParent?: boolean;
}): string {
  const parts = [groupKindLabel(options.kind)];
  if (options.includeParent !== false && options.parentName) {
    parts.push(`rattaché à ${options.parentName}`);
  }
  if (options.size === null) {
    parts.push('effectif non renseigné');
  } else {
    parts.push(`${options.size} étudiant${options.size > 1 ? 's' : ''}`);
  }
  return parts.join(' · ');
}

export function trackLabel(programCode: string, semester: number): string {
  return `${programCode} · S${semester}`;
}

export function moduleSubtitle(options: {
  code: string | null;
  trackLabels: string[];
}): string {
  const parts = [options.code ? `Code ${options.code}` : 'Sans code'];
  if (options.trackLabels.length === 0) {
    parts.push('aucun parcours associé');
  } else {
    parts.push(...options.trackLabels);
  }
  return parts.join(' · ');
}
