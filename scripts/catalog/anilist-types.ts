export type AniFormat = "TV" | "TV_SHORT" | "ONA" | "MOVIE" | "OVA" | "SPECIAL" | "MUSIC" | string;
export type AniStatus = "RELEASING" | "FINISHED" | "NOT_YET_RELEASED" | "HIATUS" | "CANCELLED";

export interface AniRelationNode {
  id: number;
  type: "ANIME" | "MANGA";
  format: AniFormat | null;
  status: AniStatus | null;
  startDate?: { year: number | null; month: number | null; day: number | null };
}

export interface AniMedia {
  id: number;
  title: { romaji: string | null; english: string | null; native: string | null };
  synonyms?: string[];
  format: AniFormat | null;
  status: AniStatus;
  episodes: number | null;
  /** minutos por episódio */
  duration?: number | null;
  startDate: { year: number | null; month: number | null; day: number | null };
  coverImage: { large: string | null; extraLarge?: string | null };
  genres: string[];
  nextAiringEpisode: { episode: number; airingAt: number } | null;
  relations: { edges: { relationType: string; node: AniRelationNode }[] };
}
