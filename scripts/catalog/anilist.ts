import type { AniMedia } from "./anilist-types";

const FIELDS = `
      id
      title { romaji english native }
      synonyms
      format status episodes duration
      startDate { year month day }
      coverImage { large extraLarge }
      genres
      nextAiringEpisode { episode airingAt }
      relations { edges { relationType node { id type format status startDate { year month day } } } }`;

const BY_IDS = `query ($page: Int, $ids: [Int]) {
  Page(page: $page, perPage: 50) {
    pageInfo { hasNextPage }
    media(type: ANIME, id_in: $ids, isAdult: false) {${FIELDS}
    }
  }
}`;

const QUERY = `query ($page: Int, $genres: [String]) {
  Page(page: $page, perPage: 50) {
    pageInfo { hasNextPage }
    media(type: ANIME, genre_in: $genres, isAdult: false, sort: ID) {${FIELDS}
    }
  }
}`;

const POPULAR = QUERY.replace("sort: ID", "sort: POPULARITY_DESC");

interface Deps {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** pausa entre páginas: limite AniList 30–90 pedidos/min */
  pauseMs?: number;
}

/** Descarrega todos os animes (não adultos) dos géneros dados. */
export function fetchAnilist(genres: string[], deps: Deps = {}): Promise<AniMedia[]> {
  return paged(QUERY, { genres }, deps);
}

/**
 * Catálogo: os géneros "completos" vêm todos; os restantes só os mais populares (até maxPages × 50 por género),
 * para não alongar a atualização (limite de 30 pedidos/min da AniList e minutos do GitHub Actions).
 */
export async function fetchAnilistCatalog(full: string[], popular: string[], maxPages: number, deps: Deps = {}): Promise<AniMedia[]> {
  const out = new Map<number, AniMedia>();
  if (full.length) for (const m of await paged(QUERY, { genres: full }, deps)) out.set(m.id, m);
  // genre_in da AniList exige TODOS os géneros dados, por isso cada género é pedido à parte.
  for (const g of popular) for (const m of await paged(POPULAR, { genres: [g] }, deps, maxPages)) if (!out.has(m.id)) out.set(m.id, m);
  return [...out.values()];
}

/** Descarrega animes por id (temporadas em falta). */
export async function fetchAnilistByIds(ids: number[], deps: Deps = {}): Promise<AniMedia[]> {
  const out: AniMedia[] = [];
  for (let i = 0; i < ids.length; i += 50) out.push(...(await paged(BY_IDS, { ids: ids.slice(i, i + 50) }, deps)));
  return out;
}

async function paged(query: string, vars: Record<string, unknown>, deps: Deps, maxPages = Infinity): Promise<AniMedia[]> {
  const f = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const pause = deps.pauseMs ?? 2100;
  const all: AniMedia[] = [];
  let page = 1;
  let retries = 0;
  for (;;) {
    const res = await f("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { page, ...vars } }),
    });
    if (res.status === 429 || res.status >= 500) {
      if (++retries > 5) throw new Error(`AniList falhou (${res.status}) na página ${page}`);
      const wait = Number(res.headers.get("Retry-After") ?? "60");
      await sleep((Number.isFinite(wait) ? wait : 60) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`AniList ${res.status}: ${await res.text()}`);
    retries = 0;
    const body = (await res.json()) as { data: { Page: { pageInfo: { hasNextPage: boolean }; media: AniMedia[] } } };
    all.push(...body.data.Page.media);
    if (!body.data.Page.pageInfo.hasNextPage || page >= maxPages) return all;
    page++;
    await sleep(pause);
  }
}
