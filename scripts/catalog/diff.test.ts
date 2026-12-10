import { describe, it, expect } from "vitest";
import { diffCatalogs } from "./diff";
import { cat, ser, wo } from "./fixtures";

describe("diffCatalogs", () => {
  it("no events on first run", () => {
    expect(diffCatalogs(null, cat(ser("1"), ser("2")))).toEqual([]);
  });

  it("no events when previous catalog was empty", () => {
    expect(diffCatalogs(cat(), cat(ser("1"), ser("2")))).toEqual([]);
  });

  it("new-series", () => {
    expect(diffCatalogs(cat(ser("1")), cat(ser("1"), ser("2")))).toEqual([{ kind: "new-series", seriesId: "2", title: "Anime 2" }]);
  });

  it("não avisa títulos que só entraram porque se acrescentou um género ao catálogo", () => {
    const prev = { ...cat(ser("1", { genres: ["Romance"] })), genres: ["Romance"] };
    const next = { ...cat(ser("1", { genres: ["Romance"] }), ser("2", { genres: ["Action"] }), ser("3", { genres: ["Romance", "Action"] })), genres: ["Romance", "Action"] };
    expect(diffCatalogs(prev, next)).toEqual([{ kind: "new-series", seriesId: "3", title: "Anime 3" }]);
  });

  it("catálogo antigo sem lista de géneros conta como só Romance", () => {
    const next = { ...cat(ser("1", { genres: ["Romance"] }), ser("2", { genres: ["Comedy"] })), genres: ["Romance", "Comedy"] };
    expect(diffCatalogs(cat(ser("1", { genres: ["Romance"] })), next)).toEqual([]);
  });

  it("new-series when a known title arrives at a Portuguese service", () => {
    expect(diffCatalogs(cat(ser("1"), ser("2", { where: [] })), cat(ser("1"), ser("2", { where: [wo({ dubPtBr: true })] })))).toEqual([{ kind: "new-series", seriesId: "2", title: "Anime 2" }]);
  });

  it("no event for a new title that is unavailable in Portugal", () => {
    expect(diffCatalogs(cat(ser("1")), cat(ser("1"), ser("2", { where: [] })))).toEqual([]);
  });

  it("no new-series or dub flood when a data source starts returning data", () => {
    const prev = { ...cat(ser("1", { where: [] }), ser("2", { where: [wo({ dubPtBr: null })] })), sources: { sa: false, tmdb: true } };
    const next = { ...cat(ser("1"), ser("2", { where: [wo({ dubPtBr: true })] })), sources: { sa: true, tmdb: true } };
    expect(diffCatalogs(prev, next)).toEqual([]);
  });

  it("dub", () => {
    const prev = cat(ser("1", { where: [wo({ dubPtBr: null })] }));
    const next = cat(ser("1", { where: [wo({ dubPtBr: true })] }));
    expect(diffCatalogs(prev, next)).toEqual([{ kind: "dub", seriesId: "1", title: "Anime 1", detail: "Crunchyroll" }]);
  });

  it("no dub event when another service already had the dub", () => {
    const prev = cat(ser("1", { where: [wo({ dubPtBr: true })] }));
    const next = cat(ser("1", { where: [wo({ dubPtBr: true }), wo({ service: "netflix", serviceName: "Netflix", dubPtBr: true })] }));
    expect(diffCatalogs(prev, next)).toEqual([]);
  });

  it("episode", () => {
    const prev = cat(ser("1", { status: "RELEASING", nextEpisode: { episode: 5, airingAt: 1 } }));
    const next = cat(ser("1", { status: "RELEASING", nextEpisode: { episode: 6, airingAt: 2 } }));
    expect(diffCatalogs(prev, next)).toEqual([{ kind: "episode", seriesId: "1", title: "Anime 1", detail: "5" }]);
  });

  it("episode when the season finale aired", () => {
    const prev = cat(ser("1", { status: "RELEASING", nextEpisode: { episode: 12, airingAt: 1 } }));
    const next = cat(ser("1", { status: "FINISHED" }));
    expect(diffCatalogs(prev, next)).toEqual([{ kind: "episode", seriesId: "1", title: "Anime 1", detail: "12" }]);
  });

  it("season-announced", () => {
    const prev = cat(ser("1"));
    const next = cat(ser("1", { upcomingSeason: { anilistId: 9 } }));
    expect(diffCatalogs(prev, next)).toEqual([{ kind: "season-announced", seriesId: "1", title: "Anime 1" }]);
    expect(diffCatalogs(next, next)).toEqual([]);
  });

  it("season-premiere", () => {
    const prev = cat(ser("1", { upcomingSeason: { anilistId: 9 } }));
    const next = cat(ser("1", { seasons: 2, status: "RELEASING", nextEpisode: { episode: 2, airingAt: 5 } }));
    expect(diffCatalogs(prev, next)).toEqual([{ kind: "season-premiere", seriesId: "1", title: "Anime 1", detail: "2" }]);
  });
});
