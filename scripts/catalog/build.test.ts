import { it, expect } from "vitest";
import { buildCatalog } from "./build";
import type { AniMedia } from "./anilist-types";
import type { SAShow } from "./availability";

const ani: AniMedia = {
  id: 10,
  title: { romaji: "Horimiya", english: "Horimiya", native: null },
  format: "TV",
  status: "FINISHED",
  episodes: 13,
  startDate: { year: 2021, month: 1, day: 10 },
  coverImage: { large: "https://img/10.jpg" },
  genres: ["Romance"],
  nextAiringEpisode: null,
  relations: { edges: [] },
};
const cached: SAShow = {
  id: "sa1",
  title: "Horimiya",
  originalTitle: "ホリミヤ",
  firstAirYear: 2021,
  streamingOptions: { pt: [{ service: { id: "crunchyroll", name: "Crunchyroll" }, type: "subscription", link: "https://cr/h", audios: [{ language: "jpn" }], subtitles: [{ closedCaptions: false, locale: { language: "por" } }] }] },
};

it("keeps yesterday availability when API fails", async () => {
  const { catalog, shows } = await buildCatalog(
    { refreshAvailability: true, previous: null, cachedShows: [cached] },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => { throw new Error("429"); }, apiKey: "k" },
  );
  expect(shows).toEqual([cached]);
  expect(catalog.series).toHaveLength(1);
  expect(catalog.series[0].where[0]).toMatchObject({ service: "crunchyroll", subPt: true, dubPtBr: false });
});

it("keeps the cache when the API returns nothing", async () => {
  const { shows } = await buildCatalog(
    { refreshAvailability: true, previous: null, cachedShows: [cached] },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => [], apiKey: "k" },
  );
  expect(shows).toEqual([cached]);
});

it("uses the cache without calling the API when not refreshing", async () => {
  let called = false;
  const { catalog } = await buildCatalog(
    { refreshAvailability: false, previous: null, cachedShows: [cached] },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => ((called = true), []), apiKey: "k" },
  );
  expect(called).toBe(false);
  expect(catalog.series).toHaveLength(1);
});

it("keeps series with nowhere to watch in Portugal, with an empty list", async () => {
  const { catalog } = await buildCatalog(
    { refreshAvailability: false, previous: null, cachedShows: [] },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => [], apiKey: "k" },
  );
  expect(catalog.series).toHaveLength(1);
  expect(catalog.series[0].where).toEqual([]);
});

it("adds services found only on TMDB, with language to confirm", async () => {
  const { catalog, tmdbCache } = await buildCatalog(
    { refreshAvailability: true, previous: null, cachedShows: [], tmdbCache: {} },
    {
      fetchAnilist: async () => [ani],
      fetchAvailability: async () => [],
      apiKey: "k",
      tmdbToken: "t",
      fetchTmdb: async (series) => Object.fromEntries(series.map((s) => [s.id, { tmdbId: 5, where: [{ service: "tmdb:300", serviceName: "Pluto TV", link: "https://tmdb/5", dubPtBr: null, subPt: null }] }])),
    },
  );
  expect(catalog.series).toHaveLength(1);
  expect(catalog.series[0].where[0]).toMatchObject({ serviceName: "Pluto TV", dubPtBr: null });
  expect(tmdbCache["10"].tmdbId).toBe(5);
});

it("keeps the TMDB cache when TMDB fails", async () => {
  const cache = { "10": { tmdbId: 5, where: [{ service: "tmdb:8", serviceName: "Netflix", link: "https://tmdb/5", dubPtBr: null, subPt: null }] } };
  const { catalog } = await buildCatalog(
    { refreshAvailability: true, previous: null, cachedShows: [], tmdbCache: cache },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => [], tmdbToken: "t", fetchTmdb: async () => { throw new Error("down"); } },
  );
  expect(catalog.series[0].where[0].serviceName).toBe("Netflix");
});

it("treats an empty availability cache as missing and fetches", async () => {
  let called = false;
  await buildCatalog(
    { refreshAvailability: false, previous: null, cachedShows: [] },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => ((called = true), [cached]), apiKey: "k" },
  );
  expect(called).toBe(true);
});

it("records which sources returned data", async () => {
  const { catalog } = await buildCatalog(
    { refreshAvailability: false, previous: null, cachedShows: [cached] },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => [] },
  );
  expect(catalog.sources).toEqual({ sa: true, tmdb: false });
});

it("fetches sequels missing from the genre list so seasons stay together", async () => {
  const s1: AniMedia = { ...ani, id: 1, relations: { edges: [{ relationType: "SEQUEL", node: { id: 2, type: "ANIME", format: "TV", status: "FINISHED" } }] } };
  const s3: AniMedia = { ...ani, id: 3, startDate: { year: 2023, month: 1, day: 1 }, relations: { edges: [{ relationType: "PREQUEL", node: { id: 2, type: "ANIME", format: "TV", status: "FINISHED" } }] } };
  const s2: AniMedia = { ...ani, id: 2, genres: ["Comedy"], startDate: { year: 2022, month: 1, day: 1 }, relations: { edges: [{ relationType: "PREQUEL", node: { id: 1, type: "ANIME", format: "TV", status: "FINISHED" } }, { relationType: "SEQUEL", node: { id: 3, type: "ANIME", format: "TV", status: "FINISHED" } }] } };
  const asked: number[][] = [];
  const { catalog } = await buildCatalog(
    { refreshAvailability: false, previous: null, cachedShows: [cached] },
    { fetchAnilist: async () => [s1, s3], fetchAnilistByIds: async (ids) => (asked.push(ids), [s2]), fetchAvailability: async () => [] },
  );
  expect(asked).toEqual([[2]]);
  expect(catalog.series).toHaveLength(1);
  expect(catalog.series[0].seasons).toBe(3);
});
