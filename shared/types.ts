export type ServiceId = string;

export interface WatchOption {
  service: ServiceId;
  serviceName: string;
  link: string;
  /** true = tem dobragem pt-BR; false = não tem; null = idioma a confirmar */
  dubPtBr: boolean | null;
  /** true = tem legendas em português; false = não tem; null = idioma a confirmar */
  subPt: boolean | null;
  expiresOn?: string;
}

export type SeriesStatus = "RELEASING" | "FINISHED" | "NOT_YET_RELEASED" | "HIATUS" | "CANCELLED";

export interface Series {
  /** AniList id da primeira temporada TV */
  id: string;
  title: string;
  altTitles: string[];
  cover: string;
  genres: string[];
  seasons: number;
  episodes: number | null;
  status: SeriesStatus;
  year?: number;
  /** da temporada em curso */
  nextEpisode?: { episode: number; airingAt: number };
  upcomingSeason?: { anilistId: number; startDate?: string };
  where: WatchOption[];
}

export interface Catalog {
  generatedAt: string;
  country: "pt";
  series: Series[];
  /** que fontes de "onde assistir" tinham dados nesta execução */
  sources?: { sa: boolean; tmdb: boolean };
  /** géneros configurados quando o catálogo foi montado */
  genres?: string[];
}

export type EventKind = "dub" | "episode" | "season-announced" | "season-premiere" | "new-series";

export interface CatalogEvent {
  kind: EventKind;
  seriesId: string;
  title: string;
  detail?: string;
}

export interface QuietHours {
  start: string; // "HH:MM"
  end: string; // "HH:MM"
}

export interface Prefs {
  id: string;
  subscription: unknown;
  favorites: string[];
  types: Record<EventKind, boolean>;
  quiet: QuietHours;
  tz: string;
}
