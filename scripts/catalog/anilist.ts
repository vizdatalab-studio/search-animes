import type { AniMedia } from "./anilist-types";

const QUERY = `query ($page: Int, $genres: [String]) {
  Page(page: $page, perPage: 50) {
    pageInfo { hasNextPage }
    media(type: ANIME, genre_in: $genres, isAdult: false, sort: ID) {
      id
      title { romaji english native }
      synonyms
      format status episodes duration
      startDate { year month day }
      coverImage { large extraLarge }
      genres
      nextAiringEpisode { episode airingAt }
      relations { edges { relationType node { id type format status startDate { year month day } } } }
    }
  }
}`;

interface Deps {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** pausa entre páginas: limite AniList 30–90 pedidos/min */
  pauseMs?: number;
}

/** Descarrega todos os animes (não adultos) dos géneros dados. */
export async function fetchAnilist(genres: string[], deps: Deps = {}): Promise<AniMedia[]> {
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
      body: JSON.stringify({ query: QUERY, variables: { page, genres } }),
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
    if (!body.data.Page.pageInfo.hasNextPage) return all;
    page++;
    await sleep(pause);
  }
}
