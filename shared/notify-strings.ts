import type { CatalogEvent } from "./types";

export interface PushMessage { title: string; body: string; url: string }

/** Textos das notificações (pt-BR). */
export function messageFor(e: CatalogEvent): PushMessage {
  const url = `/?anime=${encodeURIComponent(e.seriesId)}`;
  switch (e.kind) {
    case "dub":
      return { title: "Chegou dublagem pt-BR", body: `${e.title} agora tem dublagem em português${e.detail ? ` na ${e.detail}` : ""}.`, url };
    case "episode":
      return { title: "Episódio novo", body: `${e.title}: saiu o episódio ${e.detail ?? "novo"}.`, url };
    case "season-announced":
      return { title: "Nova temporada anunciada", body: `${e.title} vai ter mais uma temporada.`, url };
    case "season-premiere":
      return { title: "Estreou nova temporada", body: `${e.title}: começou a temporada ${e.detail ?? "nova"}.`, url };
    case "new-series":
      return { title: "Novidade em Portugal", body: `${e.title} já dá para assistir em Portugal.`, url };
  }
}

export function groupedMessage(events: CatalogEvent[]): PushMessage {
  const names = [...new Set(events.map((e) => e.title))];
  const shown = names.slice(0, 3).join(", ");
  const more = names.length > 3 ? ` e mais ${names.length - 3}` : "";
  return { title: `${events.length} novidades`, body: `${shown}${more}.`, url: "/" };
}
