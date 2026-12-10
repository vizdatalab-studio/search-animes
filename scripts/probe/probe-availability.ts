// Mede quantos pedidos diários a Streaming Availability precisa para cobrir anime em Portugal.
// Uso: SA_API_KEY=... npm run probe:availability   (a chave só existe em GitHub Secrets)
import { searchPage } from "../catalog/availability";

const key = process.env.SA_API_KEY;
if (!key) throw new Error("SA_API_KEY em falta");
let cursor: string | undefined;
let pages = 0;
let shows = 0;
let sample: any = null;
do {
  const page = await searchPage(key, cursor);
  pages++;
  shows += page.shows.length;
  sample ??= page.shows.find((s) => s.streamingOptions?.pt?.length);
  cursor = page.hasMore ? page.nextCursor : undefined;
  if (pages >= 60) break;
} while (cursor);
console.log(JSON.stringify({ pages, shows, hitPageCap: pages >= 60 }));
if (sample) {
  console.log("exemplo:", sample.title, sample.firstAirYear, "temporadas", sample.seasonCount, "episódios", sample.episodeCount);
  for (const o of sample.streamingOptions.pt)
    console.log(" ", o.service.id, o.type, "audios", JSON.stringify(o.audios), "subs", JSON.stringify(o.subtitles?.map((s: any) => s.locale)), "expiresOn", o.expiresOn);
}
