import type { EventKind, QuietHours } from "./types";

/** Géneros AniList incluídos no catálogo. Acrescentar um género é só acrescentá-lo aqui. */
export const GENRES: string[] = ["Romance"];
export const COUNTRY = "pt" as const;
export const TZ = "Europe/Lisbon";
export const DEFAULT_QUIET: QuietHours = { start: "23:00", end: "08:00" };
export const EVENT_KINDS: EventKind[] = ["dub", "episode", "season-announced", "season-premiere", "new-series"];
/** Eventos que só vão para quem tem o anime nos Favoritos. */
export const FAVORITES_ONLY: EventKind[] = ["episode", "season-announced", "season-premiere"];
export const MAX_PREFS = 20;
