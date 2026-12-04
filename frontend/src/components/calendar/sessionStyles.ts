/** Couleurs par type de séance pour le calendrier public. */
export function sessionTone(type: string, online: boolean) {
  if (online) {
    return {
      block: 'bg-[#e8efff] text-[#1f54e0] ring-1 ring-[#2f6bff]/30',
      chip: 'bg-[#e8efff] text-[#1f54e0]',
      accent: '#2f6bff',
    };
  }
  const key = type.toLowerCase();
  if (key.includes('tp')) {
    return {
      block: 'bg-[#ecfdf5] text-[#047857] ring-1 ring-emerald-500/25',
      chip: 'bg-emerald-50 text-emerald-700',
      accent: '#10b981',
    };
  }
  if (key.includes('td')) {
    return {
      block: 'bg-[#fff7ed] text-[#c2410c] ring-1 ring-orange-500/25',
      chip: 'bg-orange-50 text-orange-700',
      accent: '#f97316',
    };
  }
  return {
    block: 'bg-[#2f6bff] text-white shadow-md shadow-[#2f6bff]/25',
    chip: 'bg-[#e8efff] text-[#1f54e0]',
    accent: '#2f6bff',
  };
}

export function formatWeekLabel(weekStart: Date) {
  const end = new Date(weekStart);
  end.setDate(end.getDate() + 6);
  const fmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
  const year = weekStart.getFullYear();
  return `${fmt.format(weekStart)} – ${fmt.format(end)} ${year}`;
}

export function formatDayHeading(date: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T12:00:00`));
}
