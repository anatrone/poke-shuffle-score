const pad = (n: number) => String(n).padStart(2, '0');

/** "16/12/2026 14:05" in the device's local time. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function pluralize(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "16/12" and "2026 · 14:05": the two lines of a date in the history. */
export function formatDateParts(iso: string): { day: string; rest: string } {
  const d = new Date(iso);
  return {
    day: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`,
    rest: `${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}
