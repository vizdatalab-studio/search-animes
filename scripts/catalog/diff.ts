import type { Catalog, CatalogEvent, Series } from "../../shared/types";

const hasDub = (s: Series) => s.where.some((w) => w.dubPtBr === true);

/** Novidades entre o catálogo anterior e o novo. Sem catálogo anterior (ou vazio) não há novidades. */
export function diffCatalogs(prev: Catalog | null, next: Catalog): CatalogEvent[] {
  if (!prev || prev.series.length === 0) return [];
  const before = new Map(prev.series.map((s) => [s.id, s]));
  const events: CatalogEvent[] = [];

  for (const s of next.series) {
    const base = { seriesId: s.id, title: s.title };
    const p = before.get(s.id);
    if (!p) {
      events.push({ kind: "new-series", ...base });
      continue;
    }

    if (!hasDub(p) && hasDub(s)) {
      const services = s.where.filter((w) => w.dubPtBr === true).map((w) => w.serviceName);
      events.push({ kind: "dub", ...base, detail: services.join(", ") });
    }

    if (s.seasons > p.seasons) {
      events.push({ kind: "season-premiere", ...base, detail: String(s.seasons) });
    } else if (p.nextEpisode) {
      if (s.nextEpisode && s.nextEpisode.episode > p.nextEpisode.episode)
        events.push({ kind: "episode", ...base, detail: String(s.nextEpisode.episode - 1) });
      else if (!s.nextEpisode && s.status === "FINISHED")
        events.push({ kind: "episode", ...base, detail: String(p.nextEpisode.episode) });
    }

    if (s.upcomingSeason && s.upcomingSeason.anilistId !== p.upcomingSeason?.anilistId)
      events.push({ kind: "season-announced", ...base });
  }
  return events;
}
