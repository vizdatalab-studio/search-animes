import type { Series } from "../../../shared/types";

export interface Filters {
  q: string;
  genre: string; // nome AniList, ou "Todos"
  dub: boolean;
  sub: boolean;
  services: string[];
  favoritesOnly: boolean;
  hideSeen: boolean;
  onlyAvailable: boolean;
}
export interface Marks { fav: Set<string>; seen: Set<string> }

export const defaultFilters: Filters = { q: "", genre: "Romance", dub: false, sub: false, services: [], favoritesOnly: false, hideSeen: false, onlyAvailable: false };

export const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function filterSeries(list: Series[], f: Filters, marks: Marks): Series[] {
  const q = norm(f.q.trim());
  return list
    .filter((s) => {
      if (f.genre !== "Todos" && !s.genres.includes(f.genre)) return false;
      if (q && ![s.title, ...s.altTitles].some((t) => norm(t).includes(q))) return false;
      if (f.dub && !s.where.some((w) => w.dubPtBr === true)) return false;
      if (f.sub && !s.where.some((w) => w.subPt === true)) return false;
      if (f.services.length && !s.where.some((w) => f.services.includes(w.serviceName))) return false;
      if (f.favoritesOnly && !marks.fav.has(s.id)) return false;
      if (f.hideSeen && marks.seen.has(s.id)) return false;
      if (f.onlyAvailable && s.where.length === 0) return false;
      return true;
    })
    .sort((a, b) => Number(b.where.length > 0) - Number(a.where.length > 0) || a.title.localeCompare(b.title, "pt"));
}

export function serviceNames(list: Series[]): string[] {
  return [...new Set(list.flatMap((s) => s.where.map((w) => w.serviceName)))].sort((a, b) => a.localeCompare(b, "pt"));
}

/** Géneros para as abas: os configurados primeiro, depois os mais comuns no catálogo. */
export function genreTabs(list: Series[], configured: string[], max = 8): string[] {
  const count = new Map<string, number>();
  for (const s of list) for (const g of s.genres) count.set(g, (count.get(g) ?? 0) + 1);
  const rest = [...count.entries()].filter(([g]) => !configured.includes(g)).sort((a, b) => b[1] - a[1]).map(([g]) => g);
  return [...configured, ...rest].slice(0, max);
}
