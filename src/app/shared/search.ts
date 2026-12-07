/** Case- and Latin-accent-insensitive text (Devanagari vowel signs are kept). */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC').toLowerCase().trim();
}

export function matches(text: string | readonly string[], query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  const list: readonly string[] = typeof text === 'string' ? [text] : text;
  return list.some((t) => normalize(t).includes(q));
}

/** Items whose name matches the query; all items for an empty query. */
export function filterByName<T extends { name: string }>(items: readonly T[], query: string): T[] {
  return items.filter((i) => matches(i.name, query));
}
