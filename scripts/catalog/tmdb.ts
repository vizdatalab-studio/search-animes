import type { Series, WatchOption } from "../../shared/types";
import { COUNTRY } from "../../shared/config";
import { normalizeTitle } from "./match";

// TMDB: fonte extra de "onde assistir" (dados JustWatch). Não indica idioma, por isso dubPtBr/subPt ficam null.
// Exige mostrar a atribuição TMDB/JustWatch na app.

export interface TmdbTvResult { id: number; name: string; original_name: string; first_air_date?: string; genre_ids: number[]; original_language: string }
interface Provider { provider_id: number; provider_name: string }
export interface TmdbCountryProviders { link: string; flatrate?: Provider[]; free?: Provider[]; ads?: Provider[]; rent?: Provider[]; buy?: Provider[] }
export interface TmdbCacheEntry { tmdbId: number | null; where: WatchOption[] }
export type TmdbCache = Record<string, TmdbCacheEntry>;

const ANIMATION = 16;

export function pickTvResult(results: TmdbTvResult[], year?: number): TmdbTvResult | null {
  const scored = results
    .map((r) => {
      const y = r.first_air_date ? Number(r.first_air_date.slice(0, 4)) : undefined;
      const diff = year && y ? Math.abs(year - y) : 0;
      const score = (r.genre_ids.includes(ANIMATION) ? 2 : 0) + (r.original_language === "ja" ? 1 : 0) - diff;
      return { r, diff, score };
    })
    .filter((x) => x.diff <= 1)
    .sort((a, b) => b.score - a.score);
  return scored[0]?.r ?? null;
}

export function tmdbWatchOptions(pt: TmdbCountryProviders | undefined): WatchOption[] {
  if (!pt) return [];
  const seen = new Set<number>();
  const out: WatchOption[] = [];
  for (const p of [...(pt.flatrate ?? []), ...(pt.free ?? []), ...(pt.ads ?? [])]) {
    if (seen.has(p.provider_id)) continue;
    seen.add(p.provider_id);
    out.push({ service: `tmdb:${p.provider_id}`, serviceName: p.provider_name, link: pt.link, dubPtBr: null, subPt: null });
  }
  return out;
}

const key = (name: string) => normalizeTitle(name.replace(/\b(amazon|channel|with ads|standard)\b/gi, ""));

/** Junta as opções: as da Streaming Availability (com idioma e link direto) ganham; da TMDB entram só serviços novos. */
export function mergeWhere(sa: WatchOption[], tmdb: WatchOption[]): WatchOption[] {
  const have = new Set(sa.map((w) => key(w.serviceName)));
  return [...sa, ...tmdb.filter((w) => !have.has(key(w.serviceName)))];
}

async function getJson<T>(url: string, token: string, f: typeof fetch): Promise<T> {
  const res = await f(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  return (await res.json()) as T;
}

/** Atualiza a cache TMDB para as séries dadas. Pedidos falhados mantêm a entrada anterior. */
export async function fetchTmdbWhere(
  series: Pick<Series, "id" | "title" | "altTitles" | "year">[],
  token: string,
  cache: TmdbCache,
  f: typeof fetch = fetch,
): Promise<TmdbCache> {
  const out: TmdbCache = { ...cache };
  for (const s of series) {
    try {
      let tmdbId = cache[s.id]?.tmdbId ?? null;
      if (tmdbId == null) {
        for (const t of [s.title, ...s.altTitles.filter((x) => /[a-z]/i.test(x)).slice(0, 2)]) {
          const q = new URLSearchParams({ query: t, language: "pt-BR" });
          const r = await getJson<{ results: TmdbTvResult[] }>(`https://api.themoviedb.org/3/search/tv?${q}`, token, f);
          const hit = pickTvResult(r.results, s.year);
          if (hit) { tmdbId = hit.id; break; }
        }
      }
      if (tmdbId == null) { out[s.id] = { tmdbId: null, where: [] }; continue; }
      const p = await getJson<{ results: Record<string, TmdbCountryProviders> }>(`https://api.themoviedb.org/3/tv/${tmdbId}/watch/providers`, token, f);
      out[s.id] = { tmdbId, where: tmdbWatchOptions(p.results[COUNTRY.toUpperCase()]) };
    } catch {
      // mantém o que havia
    }
  }
  return out;
}
