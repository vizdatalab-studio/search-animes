import { describe, it, expect } from "vitest";
import { pickTvResult, tmdbWatchOptions, mergeWhere } from "./tmdb";
import { wo } from "./fixtures";

describe("pickTvResult", () => {
  const results = [
    { id: 1, name: "Horimiya", original_name: "ホリミヤ", first_air_date: "2021-01-10", genre_ids: [16], original_language: "ja" },
    { id: 2, name: "Horimiya", original_name: "Horimiya", first_air_date: "2021-02-19", genre_ids: [18], original_language: "ja" },
  ];
  it("prefers Japanese animation with a close year", () => {
    expect(pickTvResult(results, 2021)?.id).toBe(1);
  });
  it("rejects results far from the year", () => {
    expect(pickTvResult(results, 2015)).toBeNull();
  });
});

describe("tmdbWatchOptions", () => {
  it("lists streaming and free providers with unknown language", () => {
    const out = tmdbWatchOptions({
      link: "https://www.themoviedb.org/tv/1/watch?locale=PT",
      flatrate: [{ provider_id: 8, provider_name: "Netflix" }],
      free: [{ provider_id: 300, provider_name: "Pluto TV" }],
      buy: [{ provider_id: 2, provider_name: "Apple TV" }],
    });
    expect(out.map((o) => o.serviceName)).toEqual(["Netflix", "Pluto TV"]);
    expect(out[0]).toMatchObject({ service: "tmdb:8", dubPtBr: null, subPt: null, link: "https://www.themoviedb.org/tv/1/watch?locale=PT" });
  });
});

describe("mergeWhere", () => {
  it("keeps Streaming Availability entries and adds only new services from TMDB", () => {
    const sa = [wo({ service: "netflix", serviceName: "Netflix", dubPtBr: true })];
    const tm = [wo({ service: "tmdb:8", serviceName: "Netflix", dubPtBr: null }), wo({ service: "tmdb:300", serviceName: "Pluto TV", dubPtBr: null })];
    const out = mergeWhere(sa, tm);
    expect(out.map((o) => o.serviceName)).toEqual(["Netflix", "Pluto TV"]);
    expect(out[0].dubPtBr).toBe(true);
  });
});
