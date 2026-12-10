import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { CatalogEvent, Prefs } from "../../shared/types";
import { TZ } from "../../shared/config";
import { groupedMessage, messageFor, type PushMessage } from "../../shared/notify-strings";
import { inQuietHours, selectFor } from "./select";
import { vapidFromSecret } from "./vapid";

export interface NotifyApi {
  listPrefs(): Promise<Prefs[]>;
  getPending(id: string): Promise<CatalogEvent[]>;
  putPending(id: string, events: CatalogEvent[]): Promise<void>;
  deletePrefs(id: string): Promise<void>;
}
export type PushFn = (subscription: unknown, payload: string) => Promise<void>;

const GROUP_ABOVE = 3;

/** Envia as novidades a cada telemóvel, retendo-as durante as horas de silêncio. */
export async function runNotify(events: CatalogEvent[], api: NotifyApi, push: PushFn, now: Date, log: (m: string) => void = () => {}) {
  for (const p of await api.listPrefs()) {
    try {
      await notifyOne(p, events, api, push, now, log);
    } catch (e) {
      log(`Erro ao processar ${p.id}: ${(e as Error).message}`);
    }
  }
}

async function notifyOne(p: Prefs, events: CatalogEvent[], api: NotifyApi, push: PushFn, now: Date, log: (m: string) => void) {
  {
    const mine = selectFor(events, p);
    const pending = await api.getPending(p.id);
    if (inQuietHours(now, p.quiet, p.tz || TZ)) {
      if (mine.length) await api.putPending(p.id, [...pending, ...mine]);
      return;
    }
    const all = [...pending, ...mine];
    if (all.length === 0) return;
    const messages: PushMessage[] = all.length > GROUP_ABOVE ? [groupedMessage(all)] : all.map(messageFor);
    let expired = false;
    let delivered = 0;
    for (const m of messages) {
      try {
        await push(p.subscription, JSON.stringify(m));
        delivered++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          expired = true;
          break;
        }
        log(`Falha ao enviar para ${p.id}: ${(e as Error).message}`);
      }
    }
    if (expired) {
      await api.deletePrefs(p.id);
      return;
    }
    if (delivered === 0) {
      // nada chegou (ex. serviço de push em baixo): guarda tudo para a próxima execução
      if (mine.length) await api.putPending(p.id, all);
      return;
    }
    if (pending.length) await api.putPending(p.id, []);
  }
}

/** Repete pedidos com erro 5xx/rede (um domínio Pages novo pode dar 522 nos primeiros minutos). */
export async function fetchWithRetry(url: string, init: RequestInit, f: typeof fetch = fetch, tries = 6, delayMs = 30_000): Promise<Response> {
  for (let i = 1; ; i++) {
    try {
      const res = await f(url, init);
      if (res.status < 500 || i >= tries) return res;
    } catch (e) {
      if (i >= tries) throw e;
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
}

function httpApi(base: string, token: string): NotifyApi {
  const h = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const req = async (method: string, path: string, body?: unknown) => {
    const res = await fetchWithRetry(`${base}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }, fetch, path === "/admin/prefs" ? 6 : 2, 30_000);
    if (!res.ok) throw new Error(`Worker ${method} ${path}: ${res.status}`);
    return res;
  };
  return {
    listPrefs: async () => (await req("GET", "/admin/prefs")).json() as Promise<Prefs[]>,
    getPending: async (id) => (await req("GET", `/admin/pending/${id}`)).json() as Promise<CatalogEvent[]>,
    putPending: async (id, ev) => void (await req("PUT", `/admin/pending/${id}`, ev)),
    deletePrefs: async (id) => void (await req("DELETE", `/admin/prefs/${id}`)),
  };
}

async function main() {
  const { WORKER_URL, ADMIN_TOKEN, VAPID_SUBJECT } = process.env;
  if (!WORKER_URL || !ADMIN_TOKEN) {
    console.warn("Notificações não configuradas (faltam segredos); nada enviado.");
    return;
  }
  const events = JSON.parse(await readFile("out/events.json", "utf8")) as CatalogEvent[];
  const webpush = await import("web-push");
  const vapid = vapidFromSecret(ADMIN_TOKEN);
  webpush.setVapidDetails(VAPID_SUBJECT || "https://github.com/vizdatalab-studio/search-animes", vapid.publicKey, vapid.privateKey);
  await runNotify(events, httpApi(WORKER_URL, ADMIN_TOKEN), (sub, payload) => webpush.sendNotification(sub as any, payload, { TTL: 86400 }).then(() => {}), new Date(), console.warn);
  console.log(`Notificações processadas para ${events.length} novidades.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
