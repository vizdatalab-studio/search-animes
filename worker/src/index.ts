// Worker NextSaga: guarda a subscrição push, Favoritos e Ajustes de cada telemóvel, e a fila de avisos retidos.
import type { EventKind, Prefs } from "../../shared/types";
import { EVENT_KINDS, MAX_PREFS } from "../../shared/config";

export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(opts: { prefix: string }): Promise<{ keys: { name: string }[] }>;
}
export interface Env { PREFS: KV; ADMIN_TOKEN: string; ALLOWED_ORIGIN: string; GH_DISPATCH_TOKEN?: string }

const DISPATCH_URL = "https://api.github.com/repos/vizdatalab-studio/search-animes/actions/workflows/update.yml/dispatches";
const REFRESH_EVERY_MS = 12 * 3600_000; // limita os minutos gastos no GitHub Actions
const REFRESH_KEY = "refresh:last";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// Só serviços de push reais dos browsers (Chrome/Android, Firefox, Safari/iPhone, Edge).
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];

function validTz(tz: unknown): boolean {
  if (typeof tz !== "string" || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function validEndpoint(e: unknown): boolean {
  if (typeof e !== "string" || e.length > 1000) return false;
  try {
    const u = new URL(e);
    return u.protocol === "https:" && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

function validPrefs(p: any, id: string): p is Prefs {
  if (!p || typeof p !== "object" || p.id !== id) return false;
  const sub = p.subscription;
  if (!sub || !validEndpoint(sub.endpoint) || typeof sub.keys !== "object") return false;
  if (!Array.isArray(p.favorites) || p.favorites.length > 2000 || !p.favorites.every((f: unknown) => typeof f === "string" && f.length < 40)) return false;
  if (!p.types || !EVENT_KINDS.every((k: EventKind) => typeof p.types[k] === "boolean")) return false;
  if (!p.quiet || !HHMM.test(p.quiet.start) || !HHMM.test(p.quiet.end)) return false;
  if (!validTz(p.tz)) return false;
  return JSON.stringify(p).length < 64_000;
}

function cors(env: Env, req: Request): Record<string, string> {
  const origin = req.headers.get("Origin");
  return origin && origin === env.ALLOWED_ORIGIN
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" }
    : {};
}

const json = (data: unknown, headers: Record<string, string> = {}, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });
const empty = (status: number, headers: Record<string, string> = {}) => new Response(null, { status, headers });

function authorized(req: Request, env: Env): boolean {
  const h = req.headers.get("Authorization") ?? "";
  const expected = `Bearer ${env.ADMIN_TOKEN}`;
  if (!env.ADMIN_TOKEN || h.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function readBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] === "api") parts.shift(); // quando corre como Pages Function em /api/*
    const c = cors(env, req);

    if (req.method === "OPTIONS") return empty(204, c);

    // Rotas públicas (a app no telemóvel)
    if (parts[0] === "refresh" && parts.length === 1) {
      const last = await env.PREFS.get(REFRESH_KEY);
      const nextAllowed = last ? new Date(Date.parse(last) + REFRESH_EVERY_MS).toISOString() : null;
      if (req.method === "GET") return json({ last, nextAllowed, enabled: !!env.GH_DISPATCH_TOKEN }, c);
      if (req.method !== "POST") return empty(405, c);
      if (!env.GH_DISPATCH_TOKEN) return empty(503, c);
      if (nextAllowed && Date.now() < Date.parse(nextAllowed)) return json({ last, nextAllowed }, c, 429);
      const gh = await fetch(DISPATCH_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "nextsaga", "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: { refresh: "true" } }),
      });
      if (gh.status !== 204) return empty(502, c);
      const now = new Date().toISOString();
      await env.PREFS.put(REFRESH_KEY, now);
      return json({ last: now, nextAllowed: new Date(Date.now() + REFRESH_EVERY_MS).toISOString() }, c, 202);
    }
    if (parts[0] === "prefs" && parts.length === 2) {
      const id = parts[1];
      if (!UUID.test(id)) return empty(400, c);
      if (req.method === "PUT") {
        const body = await readBody(req);
        if (!validPrefs(body, id)) return empty(400, c);
        const key = `prefs:${id}`;
        if ((await env.PREFS.get(key)) === null) {
          const { keys } = await env.PREFS.list({ prefix: "prefs:" });
          if (keys.length >= MAX_PREFS) return empty(429, c);
        }
        await env.PREFS.put(key, JSON.stringify(body));
        return empty(204, c);
      }
      if (req.method === "DELETE") {
        await env.PREFS.delete(`prefs:${id}`);
        await env.PREFS.delete(`pending:${id}`);
        return empty(204, c);
      }
      return empty(405, c);
    }

    // Rotas do processo automático
    if (parts[0] === "admin") {
      if (!authorized(req, env)) return empty(401);
      if (parts[1] === "prefs" && parts.length === 2 && req.method === "GET") {
        const { keys } = await env.PREFS.list({ prefix: "prefs:" });
        const all = await Promise.all(keys.map((k) => env.PREFS.get(k.name)));
        return json(all.filter((x): x is string => !!x).map((x) => JSON.parse(x)));
      }
      if (parts[1] === "prefs" && parts.length === 3 && req.method === "DELETE") {
        await env.PREFS.delete(`prefs:${parts[2]}`);
        await env.PREFS.delete(`pending:${parts[2]}`);
        return empty(204);
      }
      if (parts[1] === "pending" && parts.length === 3) {
        const key = `pending:${parts[2]}`;
        if (req.method === "GET") return json(JSON.parse((await env.PREFS.get(key)) ?? "[]"));
        if (req.method === "PUT") {
          const body = await readBody(req);
          if (!Array.isArray(body)) return empty(400);
          if (body.length === 0) await env.PREFS.delete(key);
          else await env.PREFS.put(key, JSON.stringify(body));
          return empty(204);
        }
      }
      return empty(404);
    }
    return empty(404, c);
  },
};
