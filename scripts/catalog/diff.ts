import type { Catalog, CatalogEvent, Series } from "../../shared/types";

const hasDub = (s: Series) => s.where.some((w) => w.dubPtBr === true);

/** Novidades entre o catálogo anterior e o novo. Sem catálogo anterior (ou vazio) não há novidades. */
export function diffCatalogs(prev: Catalog | null, next: Catalog): CatalogEvent[] {
  if (!prev || prev.series.length === 0) return [];
  // Uma fonte que começou agora a dar dados faria parecer novidade tudo o que ela trouxe: não se avisa.
  const sourceArrived = !!next.sources && (!!next.sources.sa && !prev.sources?.sa || !!next.sources.tmdb && !prev.sources?.tmdb);
  // Catálogos de antes deste campo eram só de Romance.
  const prevGenres = prev.genres ?? ["Romance"];
  const before = new Map(prev.series.map((s) => [s.id, s]));
  const events: CatalogEvent[] = [];

  for (const s of next.series) {
    const base = { seriesId: s.id, title: s.title };
    const p = before.get(s.id);
    const available = s.where.length > 0;
    if (!p || p.where.length === 0) {
      // "novidade em Portugal": título novo ou que passou a ter onde assistir
      if (available) {
        // título que só aparece porque se acrescentou um género: não é novidade em Portugal
        const genreAdded = !p && !s.genres.some((g) => prevGenres.includes(g));
        if (!sourceArrived && !genreAdded) events.push({ kind: "new-series", ...base });
        continue;
      }
      if (!p) continue;
    }

    if (!sourceArrived && !hasDub(p) && hasDub(s)) {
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
