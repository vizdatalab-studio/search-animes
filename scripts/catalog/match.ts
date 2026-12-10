import type { Series } from "../../shared/types";
import type { SAShow } from "./availability";

/** minúsculas, sem acentos, sem pontuação nem espaços; vogais longas romanizadas colapsadas (ou→o, uu→u). */
export function normalizeTitle(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .replace(/ou/g, "o")
    .replace(/uu/g, "u");
}

type Matchable = Pick<Series, "id" | "title" | "altTitles" | "year">;

/** Liga cada série AniList a uma série da Streaming Availability por título normalizado e ano (±1). */
export function matchSeries(series: Matchable[], shows: SAShow[]): Map<string, SAShow> {
  const index = new Map<string, SAShow[]>();
  for (const sh of shows)
    for (const t of new Set([sh.title, sh.originalTitle].filter(Boolean).map(normalizeTitle))) {
      if (!t) continue;
      if (!index.has(t)) index.set(t, []);
      index.get(t)!.push(sh);
    }

  const out = new Map<string, SAShow>();
  for (const s of series) {
    let best: { show: SAShow; diff: number } | null = null;
    for (const t of [s.title, ...s.altTitles]) {
      for (const cand of index.get(normalizeTitle(t)) ?? []) {
        const diff = s.year && cand.firstAirYear ? Math.abs(s.year - cand.firstAirYear) : 0;
        if (diff > 1) continue;
        if (!best || diff < best.diff) best = { show: cand, diff };
      }
    }
    if (best) out.set(s.id, best.show);
  }
  return out;
}
