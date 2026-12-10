import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { Catalog, Series } from "../../shared/types";
import { COUNTRY, FULL_GENRES, GENRES, POPULAR_PAGES } from "../../shared/config";
import type { AniMedia } from "./anilist-types";
import { fetchAnilistCatalog, fetchAnilistByIds } from "./anilist";
import { fetchAvailability, toWatchOptions, type SAShow } from "./availability";
import { groupSeasons } from "./group-seasons";
import { matchSeries } from "./match";
import { diffCatalogs } from "./diff";
import { fetchTmdbWhere, mergeWhere, type TmdbCache } from "./tmdb";

export interface BuildDeps {
  fetchAnilist: (genres: string[]) => Promise<AniMedia[]>;
  fetchAnilistByIds?: (ids: number[]) => Promise<AniMedia[]>;
  fetchAvailability: (key: string) => Promise<SAShow[]>;
  apiKey?: string;
  fetchTmdb?: (series: Omit<Series, "where">[], cache: TmdbCache) => Promise<TmdbCache>;
  tmdbToken?: string;
  log?: (msg: string) => void;
}

export async function buildCatalog(
  opts: { refreshAvailability: boolean; previous: Catalog | null; cachedShows: SAShow[] | null; tmdbCache?: TmdbCache | null },
  deps: BuildDeps,
): Promise<{ catalog: Catalog; shows: SAShow[]; tmdbCache: TmdbCache; refreshed: boolean }> {
  const log = deps.log ?? (() => {});
  const media = await deps.fetchAnilist(GENRES);
  // Temporadas do meio podem não ter o género (cada entrada AniList tem os seus): buscá-las para não partir a série.
  if (deps.fetchAnilistByIds) {
    const have = new Set(media.map((m) => m.id));
    const missing = new Set<number>();
    for (const m of media)
      for (const e of m.relations?.edges ?? [])
        if (["SEQUEL", "PREQUEL"].includes(e.relationType) && e.node.type === "ANIME" && e.node.status !== "NOT_YET_RELEASED" && ["TV", "TV_SHORT", "ONA"].includes(e.node.format ?? "") && !have.has(e.node.id))
          missing.add(e.node.id);
    if (missing.size) {
      try {
        media.push(...(await deps.fetchAnilistByIds([...missing])));
      } catch (e) {
        log(`AniList (temporadas em falta) falhou: ${(e as Error).message}`);
      }
    }
  }
  const groups = groupSeasons(media).filter((g) => g.genres.some((x) => GENRES.includes(x)));

  let shows = opts.cachedShows ?? [];
  let refreshed = false;
  const mustFetch = opts.refreshAvailability || shows.length === 0;
  if (mustFetch && deps.apiKey) {
    try {
      const fresh = await deps.fetchAvailability(deps.apiKey);
      if (fresh.length > 0 || shows.length === 0) {
        shows = fresh;
        refreshed = fresh.length > 0;
      }
      else log("Streaming Availability devolveu 0 séries; mantém-se a cache anterior.");
    } catch (e) {
      log(`Streaming Availability falhou (${(e as Error).message}); mantém-se a cache anterior.`);
    }
  }

  let tmdbCache: TmdbCache = opts.tmdbCache ?? {};
  if ((opts.refreshAvailability || !opts.tmdbCache || Object.keys(opts.tmdbCache).length === 0) && deps.tmdbToken && deps.fetchTmdb) {
    try {
      tmdbCache = await deps.fetchTmdb(groups, tmdbCache);
      if (opts.refreshAvailability) refreshed = true;
    } catch (e) {
      log(`TMDB falhou (${(e as Error).message}); mantém-se a cache anterior.`);
    }
  }

  const matches = matchSeries(groups, shows);
  const series: Series[] = [];
  for (const g of groups) {
    const show = matches.get(g.id);
    const where = mergeWhere(show ? toWatchOptions(show) : [], tmdbCache[g.id]?.where ?? []);
    series.push({ ...g, where });
  }
  series.sort((a, b) => a.title.localeCompare(b.title, "pt"));
  const sources = { sa: shows.length > 0, tmdb: Object.values(tmdbCache).some((e) => e.where.length > 0) };
  return { catalog: { generatedAt: new Date().toISOString(), country: COUNTRY, series, sources, genres: GENRES }, shows, tmdbCache, refreshed };
}

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch {
    return null;
  }
}

/** Entrada: lê prev/ (publicado na execução anterior), escreve out/. */
async function main() {
  const previous = await readJson<Catalog>("prev/catalog.json");
  const cachedShows = await readJson<SAShow[]>("prev/availability-cache.json");
  const tmdbCache = await readJson<TmdbCache>("prev/tmdb-cache.json");
  // Disponibilidade 1 vez por dia: quando a última consulta tem mais de 20 h (não depende da hora exata do cron).
  const meta = await readJson<{ availabilityFetchedAt?: string }>("prev/meta.json");
  const last = meta?.availabilityFetchedAt ? Date.parse(meta.availabilityFetchedAt) : 0;
  const refresh = process.env.REFRESH_AVAILABILITY === "1" || Date.now() - last > 20 * 3600 * 1000;
  const tmdbToken = process.env.TMDB_TOKEN;
  const { catalog, shows, tmdbCache: newTmdb, refreshed } = await buildCatalog(
    { refreshAvailability: refresh, previous, cachedShows, tmdbCache },
    {
      fetchAnilist: (g) => fetchAnilistCatalog(g.filter((x) => FULL_GENRES.includes(x)), g.filter((x) => !FULL_GENRES.includes(x)), POPULAR_PAGES),
      fetchAnilistByIds: (ids) => fetchAnilistByIds(ids),
      fetchAvailability: (k) => fetchAvailability(k),
      apiKey: process.env.SA_API_KEY,
      tmdbToken,
      fetchTmdb: tmdbToken ? (series, cache) => fetchTmdbWhere(series, tmdbToken, cache) : undefined,
      log: console.warn,
    },
  );
  const events = diffCatalogs(previous, catalog);
  await mkdir("out", { recursive: true });
  await writeFile("out/catalog.json", JSON.stringify(catalog));
  await writeFile("out/availability-cache.json", JSON.stringify(shows));
  await writeFile("out/tmdb-cache.json", JSON.stringify(newTmdb));
  await writeFile("out/meta.json", JSON.stringify({ availabilityFetchedAt: refreshed ? new Date().toISOString() : meta?.availabilityFetchedAt }));
  await writeFile("out/events.json", JSON.stringify(events, null, 1));
  console.log(`Catálogo: ${catalog.series.length} séries, ${shows.length} séries SA, ${Object.values(newTmdb).filter((e) => e.where.length > 0).length} com serviço via TMDB, ${catalog.series.filter((x) => x.where.length > 0).length} com onde ver, ${events.length} novidades.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
