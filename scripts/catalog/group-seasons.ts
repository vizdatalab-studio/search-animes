import type { Series } from "../../shared/types";
import type { AniMedia } from "./anilist-types";

const SEASON_FORMATS = new Set(["TV", "TV_SHORT", "ONA"]);
const isSeasonFormat = (f: string | null | undefined) => !!f && SEASON_FORMATS.has(f);

type Base = Omit<Series, "where">;

function dateStr(d?: { year: number | null; month: number | null; day: number | null }): string | undefined {
  if (!d?.year) return undefined;
  const p = (n: number | null) => String(n ?? 1).padStart(2, "0");
  return `${d.year}-${p(d.month)}-${p(d.day)}`;
}

function sortKey(m: AniMedia): string {
  return dateStr(m.startDate) ?? "9999";
}

/** Agrupa temporadas AniList (TV/TV_SHORT/ONA ligadas por SEQUEL/PREQUEL) numa série. */
export function groupSeasons(media: AniMedia[]): Base[] {
  const byId = new Map<number, AniMedia>();
  for (const m of media) if (isSeasonFormat(m.format)) byId.set(m.id, m);

  // union-find
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  for (const id of byId.keys()) parent.set(id, id);
  for (const m of byId.values())
    for (const e of m.relations?.edges ?? [])
      if ((e.relationType === "SEQUEL" || e.relationType === "PREQUEL") && byId.has(e.node.id)) parent.set(find(m.id), find(e.node.id));

  const groups = new Map<number, AniMedia[]>();
  for (const id of byId.keys()) {
    const r = find(id);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(byId.get(id)!);
  }

  const out: Base[] = [];
  for (const members of groups.values()) {
    members.sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || a.id - b.id);
    const released = members.filter((m) => m.status !== "NOT_YET_RELEASED");
    if (released.length === 0) continue;
    const memberIds = new Set(members.map((m) => m.id));
    const root = released[0];
    const latest = released[released.length - 1];

    let episodes: number | null = null;
    for (const m of released) {
      const n = m.episodes ?? (m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : null);
      if (n != null) episodes = (episodes ?? 0) + n;
    }

    // temporada anunciada: membro ainda não estreado ou sequela anunciada fora da lista
    let upcomingSeason: Base["upcomingSeason"];
    const pendingMember = members.find((m) => m.status === "NOT_YET_RELEASED");
    if (pendingMember) upcomingSeason = { anilistId: pendingMember.id, startDate: dateStr(pendingMember.startDate) };
    else
      for (const m of released)
        for (const e of m.relations?.edges ?? [])
          if (e.relationType === "SEQUEL" && !memberIds.has(e.node.id) && e.node.type !== "MANGA" && isSeasonFormat(e.node.format) && e.node.status === "NOT_YET_RELEASED")
            upcomingSeason ??= { anilistId: e.node.id, startDate: dateStr(e.node.startDate) };

    const title = root.title.english || root.title.romaji || root.title.native || String(root.id);
    const alt = new Set<string>();
    for (const m of members) for (const t of [m.title.english, m.title.romaji, m.title.native, ...(m.synonyms ?? [])]) if (t && t !== title) alt.add(t);

    const releasing = released.find((m) => m.nextAiringEpisode);
    out.push({
      id: String(root.id),
      title,
      altTitles: [...alt],
      cover: root.coverImage.extraLarge || root.coverImage.large || "",
      genres: [...new Set(members.flatMap((m) => m.genres))],
      seasons: released.length,
      episodes,
      status: latest.status,
      year: root.startDate.year ?? undefined,
      ...(releasing?.nextAiringEpisode ? { nextEpisode: { ...releasing.nextAiringEpisode } } : {}),
      ...(upcomingSeason ? { upcomingSeason } : {}),
    });
  }
  return out;
}
