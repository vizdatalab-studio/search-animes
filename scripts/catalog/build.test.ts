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

it("leaves out series with nowhere to watch in Portugal", async () => {
  const { catalog } = await buildCatalog(
    { refreshAvailability: false, previous: null, cachedShows: [] },
    { fetchAnilist: async () => [ani], fetchAvailability: async () => [], apiKey: "k" },
  );
  expect(catalog.series).toEqual([]);
});
