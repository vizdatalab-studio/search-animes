import type { CatalogEvent, Prefs, QuietHours } from "../../shared/types";
import { FAVORITES_ONLY } from "../../shared/config";

/** Eventos que interessam a uma pessoa: tipo ligado e, para episódios/temporadas, só Favoritos. */
export function selectFor(events: CatalogEvent[], prefs: Prefs): CatalogEvent[] {
  const favs = new Set(prefs.favorites);
  return events.filter((e) => prefs.types[e.kind] !== false && (!FAVORITES_ONLY.includes(e.kind) || favs.has(e.seriesId)));
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Está dentro das horas de silêncio no fuso da pessoa? Janela que atravessa a meia-noite é suportada. */
export function inQuietHours(now: Date, quiet: QuietHours, tz: string): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const t = Number(parts.find((p) => p.type === "hour")!.value) * 60 + Number(parts.find((p) => p.type === "minute")!.value);
  const s = minutes(quiet.start);
  const e = minutes(quiet.end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}
