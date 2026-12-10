import type { EventKind, QuietHours } from "./types";

/** Géneros AniList incluídos no catálogo (o primeiro é o separador que abre na app). */
export const GENRES: string[] = ["Romance", "Comedy", "Drama", "Fantasy", "Slice of Life", "Action"];
/** Géneros buscados por inteiro; os outros de GENRES só pelos mais populares (POPULAR_PAGES × 50 títulos por género). */
export const FULL_GENRES: string[] = ["Romance"];
export const POPULAR_PAGES = 10;
export const COUNTRY = "pt" as const;
export const TZ = "Europe/Lisbon";
export const DEFAULT_QUIET: QuietHours = { start: "23:00", end: "08:00" };
export const EVENT_KINDS: EventKind[] = ["dub", "episode", "season-announced", "season-premiere", "new-series"];
/** Eventos que só vão para quem tem o anime nos Favoritos. */
export const FAVORITES_ONLY: EventKind[] = ["episode", "season-announced", "season-premiere"];
export const MAX_PREFS = 20;
