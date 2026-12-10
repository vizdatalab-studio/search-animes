import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { Catalog, Series } from "../../shared/types";
import { COUNTRY, GENRES } from "../../shared/config";
import type { AniMedia } from "./anilist-types";
import { fetchAnilist } from "./anilist";
import { fetchAvailability, toWatchOptions, type SAShow } from "./availability";
import { groupSeasons } from "./group-seasons";
import { matchSeries } from "./match";
import { diffCatalogs } from "./diff";
import { fetchTmdbWhere, mergeWhere, type TmdbCache } from "./tmdb";

export interface BuildDeps {
  fetchAnilist: (genres: string[]) => Promise<AniMedia[]>;
  fetchAvailability: (key: string) => Promise<SAShow[]>;
  apiKey?: string;
  fetchTmdb?: (series: Omit<Series, "where">[], cache: TmdbCache) => Promise<TmdbCache>;
  tmdbToken?: string;
  log?: (msg: string) => void;
}

export async function buildCatalog(
  opts: { refreshAvailability: boolean; previous: Catalog | null; cachedShows: SAShow[] | null; tmdbCache?: TmdbCache | null },
  deps: BuildDeps,
): Promise<{ catalog: Catalog; shows: SAShow[]; tmdbCache: TmdbCache }> {
  const log = deps.log ?? (() => {});
  const media = await deps.fetchAnilist(GENRES);
  const groups = groupSeasons(media).filter((g) => g.genres.some((x) => GENRES.includes(x)));

  let shows = opts.cachedShows ?? [];
  const mustFetch = opts.refreshAvailability || opts.cachedShows === null;
  if (mustFetch && deps.apiKey) {
    try {
      const fresh = await deps.fetchAvailability(deps.apiKey);
      if (fresh.length > 0 || shows.length === 0) shows = fresh;
      else log("Streaming Availability devolveu 0 séries; mantém-se a cache anterior.");
    } catch (e) {
      log(`Streaming Availability falhou (${(e as Error).message}); mantém-se a cache anterior.`);
    }
  }

  let tmdbCache: TmdbCache = opts.tmdbCache ?? {};
  if ((opts.refreshAvailability || !opts.tmdbCache) && deps.tmdbToken && deps.fetchTmdb) {
    try {
      tmdbCache = await deps.fetchTmdb(groups, tmdbCache);
    } catch (e) {
      log(`TMDB falhou (${(e as Error).message}); mantém-se a cache anterior.`);
    }
  }

  const matches = matchSeries(groups, shows);
  const series: Series[] = [];
  for (const g of groups) {
    const show = matches.get(g.id);
    const where = mergeWhere(show ? toWatchOptions(show) : [], tmdbCache[g.id]?.where ?? []);
    if (where.length === 0) continue;
    series.push({ ...g, where });
  }
  series.sort((a, b) => a.title.localeCompare(b.title, "pt"));
  return { catalog: { generatedAt: new Date().toISOString(), country: COUNTRY, series }, shows, tmdbCache };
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
  const refresh = process.env.REFRESH_AVAILABILITY === "1" || new Date().getUTCHours() === 3;
  const tmdbToken = process.env.TMDB_TOKEN;
  const { catalog, shows, tmdbCache: newTmdb } = await buildCatalog(
    { refreshAvailability: refresh, previous, cachedShows, tmdbCache },
    {
      fetchAnilist: (g) => fetchAnilist(g),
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
  await writeFile("out/events.json", JSON.stringify(events, null, 1));
  console.log(`Catálogo: ${catalog.series.length} séries, ${shows.length} séries SA, ${events.length} novidades.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
