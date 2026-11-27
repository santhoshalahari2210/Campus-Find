// Transparent matching score (max 100). Suggestions only, never proof of ownership.
const STOP = new Set(['the', 'a', 'an', 'and', 'of', 'in', 'on', 'at', 'with', 'my', 'is', 'to', 'it', 'was', 'for']);
const words = (s) => new Set(String(s).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)));

export function scoreMatch(a, b) {
  const category = a.category === b.category ? 30 : 0;
  const location = a.location.trim().toLowerCase() === b.location.trim().toLowerCase() ? 20 : 0;
  const days = Math.abs(new Date(a.eventDate) - new Date(b.eventDate)) / 86400000;
  const date = days <= 14 ? Math.round(20 * (1 - days / 14)) : 0;
  const wa = words(`${a.title} ${a.description}`), wb = words(`${b.title} ${b.description}`);
  const shared = [...wa].filter((w) => wb.has(w));
  const union = new Set([...wa, ...wb]).size || 1;
  const keywords = Math.round(30 * (shared.length / union) * 2 > 30 ? 30 : 30 * (shared.length / union) * 2);
  return { score: category + location + date + keywords, breakdown: { category, location, date, keywords }, sharedKeywords: shared.slice(0, 8) };
}
