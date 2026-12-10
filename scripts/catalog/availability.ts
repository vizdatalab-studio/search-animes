import type { WatchOption } from "../../shared/types";
import { COUNTRY } from "../../shared/config";

export interface SALocale { language: string; region?: string }
export interface SAOption {
  service: { id: string; name: string };
  type: "subscription" | "free" | "addon" | "rent" | "buy" | string;
  addon?: { id: string; name: string };
  link: string;
  audios: SALocale[];
  subtitles: { closedCaptions: boolean; locale: SALocale }[];
  expiresOn?: number;
}
export interface SAShow {
  id: string;
  title: string;
  originalTitle: string;
  firstAirYear?: number;
  seasonCount?: number;
  episodeCount?: number;
  streamingOptions: Record<string, SAOption[] | undefined>;
}
export interface SAPage { shows: SAShow[]; hasMore: boolean; nextCursor?: string }

const HOST = "streaming-availability.p.rapidapi.com";
const STREAMING_TYPES = new Set(["subscription", "free", "addon"]);

/** Uma página da pesquisa: séries de animação japonesa com disponibilidade em Portugal. */
export async function searchPage(key: string, cursor?: string, f: typeof fetch = fetch): Promise<SAPage> {
  const q = new URLSearchParams({
    country: COUNTRY,
    show_type: "series",
    series_granularity: "show",
    genres: "animation",
    show_original_language: "ja",
    order_by: "original_title",
  });
  if (cursor) q.set("cursor", cursor);
  const res = await f(`https://${HOST}/shows/search/filters?${q}`, { headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": HOST } });
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 200);
    throw new Error(`Streaming Availability ${res.status} ${body}`.trim());
  }
  return (await res.json()) as SAPage;
}

/** Percorre todas as páginas. Lança erro se algum pedido falhar (quem chama reutiliza a cache). */
export async function fetchAvailability(key: string, f: typeof fetch = fetch, maxPages = 80): Promise<SAShow[]> {
  const all: SAShow[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const page = await searchPage(key, cursor, f);
    all.push(...page.shows);
    if (!page.hasMore || !page.nextCursor) return all;
    cursor = page.nextCursor;
  }
  return all;
}

function dubFlag(audios: SALocale[] | undefined): boolean | null {
  if (!audios || audios.length === 0) return null;
  const por = audios.filter((a) => a.language === "por");
  if (por.some((a) => a.region === "BRA")) return true;
  if (por.some((a) => !a.region)) return null; // português sem região: não se adivinha
  return false;
}

function subFlag(subs: SAOption["subtitles"] | undefined): boolean | null {
  if (!subs || subs.length === 0) return null;
  return subs.some((s) => s.locale?.language === "por");
}

const mergeFlag = (a: boolean | null, b: boolean | null) => (a === true || b === true ? true : a === false || b === false ? false : null);

export function toWatchOptions(show: SAShow): WatchOption[] {
  const out = new Map<string, WatchOption>();
  for (const o of show.streamingOptions[COUNTRY] ?? []) {
    if (!STREAMING_TYPES.has(o.type)) continue;
    const service = o.addon ? `${o.service.id}:${o.addon.id}` : o.service.id;
    const w: WatchOption = {
      service,
      serviceName: o.addon ? `${o.addon.name} (${o.service.name})` : o.service.name,
      link: o.link,
      dubPtBr: dubFlag(o.audios),
      subPt: subFlag(o.subtitles),
      ...(o.expiresOn ? { expiresOn: new Date(o.expiresOn * 1000).toISOString().slice(0, 10) } : {}),
    };
    const prev = out.get(service);
    if (!prev) out.set(service, w);
    else {
      prev.dubPtBr = mergeFlag(prev.dubPtBr, w.dubPtBr);
      prev.subPt = mergeFlag(prev.subPt, w.subPt);
    }
  }
  return [...out.values()];
}
