import type { Catalog, Series, WatchOption } from "../../shared/types";

export const wo = (over: Partial<WatchOption> = {}): WatchOption => ({
  service: "crunchyroll",
  serviceName: "Crunchyroll",
  link: "https://cr/x",
  dubPtBr: false,
  subPt: true,
  ...over,
});

export const ser = (id: string, over: Partial<Series> = {}): Series => ({
  id,
  title: `Anime ${id}`,
  altTitles: [],
  cover: "",
  genres: ["Romance"],
  seasons: 1,
  episodes: 12,
  status: "FINISHED",
  where: [wo()],
  ...over,
});

export const cat = (...series: Series[]): Catalog => ({ generatedAt: "2026-12-10T00:00:00Z", country: "pt", series });
