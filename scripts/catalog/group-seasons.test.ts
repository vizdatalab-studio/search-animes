import { describe, it, expect } from "vitest";
import { groupSeasons } from "./group-seasons";
import type { AniMedia } from "./anilist-types";

function media(id: number, over: Partial<AniMedia> = {}, rel: [string, number, Partial<AniMedia>?][] = []): AniMedia {
  return {
    id,
    title: { romaji: `Show ${id}`, english: null, native: null },
    synonyms: [],
    format: "TV",
    status: "FINISHED",
    episodes: 12,
    startDate: { year: 2020 + id % 10, month: 1, day: 1 },
    coverImage: { large: `https://img/${id}.jpg` },
    genres: ["Romance"],
    nextAiringEpisode: null,
    relations: {
      edges: rel.map(([relationType, nid, n]) => ({
        relationType,
        node: { id: nid, type: "ANIME", format: (n?.format as string) ?? "TV", status: n?.status ?? "FINISHED" },
      })),
    },
    ...over,
  };
}

describe("groupSeasons", () => {
  it("groups sequels into one series", () => {
    const s1 = media(1, { title: { romaji: "Kaguya-sama wa Kokurasetai", english: "Kaguya-sama: Love is War", native: null } }, [["SEQUEL", 2]]);
    const s2 = media(2, {}, [["PREQUEL", 1], ["SEQUEL", 3]]);
    const s3 = media(3, { episodes: 13 }, [["PREQUEL", 2]]);
    const out = groupSeasons([s3, s1, s2]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("1");
    expect(out[0].seasons).toBe(3);
    expect(out[0].episodes).toBe(37);
    expect(out[0].title).toBe("Kaguya-sama: Love is War");
    expect(out[0].altTitles).toContain("Kaguya-sama wa Kokurasetai");
  });

  it("ignores movies and OVAs for season count", () => {
    const s1 = media(1, {}, [["SEQUEL", 2, { format: "MOVIE" }]]);
    const movie = media(2, { format: "MOVIE", episodes: 1 }, [["PREQUEL", 1]]);
    const out = groupSeasons([s1, movie]);
    expect(out).toHaveLength(1);
    expect(out[0].seasons).toBe(1);
    expect(out[0].episodes).toBe(12);
  });

  it("announced sequel becomes upcomingSeason", () => {
    const s1 = media(1, {}, [["SEQUEL", 2, { status: "NOT_YET_RELEASED" }]]);
    const out = groupSeasons([s1]);
    expect(out[0].seasons).toBe(1);
    expect(out[0].upcomingSeason?.anilistId).toBe(2);
  });

  it("announced sequel present in the list does not count as a season", () => {
    const s1 = media(1, {}, [["SEQUEL", 2, { status: "NOT_YET_RELEASED" }]]);
    const s2 = media(2, { status: "NOT_YET_RELEASED", episodes: null, startDate: { year: 2027, month: 4, day: 3 } }, [["PREQUEL", 1]]);
    const out = groupSeasons([s1, s2]);
    expect(out).toHaveLength(1);
    expect(out[0].seasons).toBe(1);
    expect(out[0].upcomingSeason).toEqual({ anilistId: 2, startDate: "2027-04-03" });
  });

  it("airing season reports next episode and counts aired episodes", () => {
    const s1 = media(1, {}, [["SEQUEL", 2]]);
    const s2 = media(2, { status: "RELEASING", episodes: null, nextAiringEpisode: { episode: 6, airingAt: 1800000000 } }, [["PREQUEL", 1]]);
    const out = groupSeasons([s1, s2]);
    expect(out[0].status).toBe("RELEASING");
    expect(out[0].nextEpisode).toEqual({ episode: 6, airingAt: 1800000000 });
    expect(out[0].episodes).toBe(17);
  });

  it("merges a full-length side-story season (Horimiya: The Missing Pieces)", () => {
    const s1 = media(1, {}, [["SIDE_STORY", 2]]);
    const s2 = media(2, { episodes: 13 }, [["PARENT", 1]]);
    const out = groupSeasons([s1, s2]);
    expect(out).toHaveLength(1);
    expect(out[0].seasons).toBe(2);
  });

  it("keeps short side stories out of the season count", () => {
    const s1 = media(1, {}, [["SIDE_STORY", 2]]);
    const s2 = media(2, { format: "ONA", episodes: 1 }, [["PARENT", 1]]);
    const out = groupSeasons([s1, s2]);
    expect(out.find((x) => x.id === "1")?.seasons).toBe(1);
  });

  it("ignores short-episode ONAs and roots the series at the TV season (Rent-a-Girlfriend)", () => {
    const shorts = media(9, { format: "ONA", episodes: 32, duration: 3, startDate: { year: 2020, month: 6, day: 1 } }, [["SEQUEL", 2], ["PARENT", 1]]);
    const s1 = media(1, { startDate: { year: 2020, month: 7, day: 1 } }, [["SEQUEL", 2]]);
    const s2 = media(2, { format: "ONA", duration: 24, startDate: { year: 2022, month: 7, day: 1 } }, [["PREQUEL", 1], ["SEQUEL", 3, { status: "NOT_YET_RELEASED", format: null as any }]]);
    const out = groupSeasons([shorts, s1, s2]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("1");
    expect(out[0].seasons).toBe(2);
    expect(out[0].upcomingSeason?.anilistId).toBe(3);
  });

  it("drops series that have not started yet", () => {
    expect(groupSeasons([media(1, { status: "NOT_YET_RELEASED" })])).toEqual([]);
  });
});
