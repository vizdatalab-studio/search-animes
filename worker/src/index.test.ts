import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import worker, { type Env, type KV } from "./index";

class MemKV implements KV {
  m = new Map<string, string>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async put(k: string, v: string) { this.m.set(k, v); }
  async delete(k: string) { this.m.delete(k); }
  async list(o: { prefix: string }) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(o.prefix)).map((name) => ({ name })) }; }
}

const ID = "123e4567-e89b-42d3-a456-426614174000";
const prefs = (id = ID) => ({
  id,
  subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "x", auth: "y" } },
  favorites: ["101921"],
  types: { dub: true, episode: true, "season-announced": true, "season-premiere": true, "new-series": false },
  quiet: { start: "23:00", end: "08:00" },
  tz: "Europe/Lisbon",
});
let env: Env;
const call = (method: string, path: string, body?: unknown, token?: string) =>
  worker.fetch(new Request(`https://w.example${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: "https://app.example", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);

beforeEach(() => { env = { PREFS: new MemKV(), ADMIN_TOKEN: "secret", ALLOWED_ORIGIN: "https://app.example" }; });

describe("worker", () => {
  it("saves and reads prefs", async () => {
    expect((await call("PUT", `/prefs/${ID}`, prefs())).status).toBe(204);
    const res = await call("GET", "/admin/prefs", undefined, "secret");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([prefs()]);
  });

  it("rejects admin calls without the token", async () => {
    expect((await call("GET", "/admin/prefs")).status).toBe(401);
    expect((await call("GET", "/admin/prefs", undefined, "wrong")).status).toBe(401);
  });

  it("rejects an invalid body", async () => {
    expect((await call("PUT", `/prefs/${ID}`, { ...prefs(), quiet: { start: "25:99", end: "08:00" } })).status).toBe(400);
    expect((await call("PUT", `/prefs/${ID}`, { ...prefs(), id: "other" })).status).toBe(400);
    expect((await call("PUT", `/prefs/not-a-uuid`, prefs("not-a-uuid"))).status).toBe(400);
    expect((await call("PUT", `/prefs/${ID}`, { ...prefs(), tz: "Foo/Bar" })).status).toBe(400);
    expect((await call("PUT", `/prefs/${ID}`, { ...prefs(), subscription: { endpoint: "https://evil.example/x", keys: {} } })).status).toBe(400);
  });

  it("limits the number of phones to 20", async () => {
    for (let i = 0; i < 20; i++) {
      const id = `123e4567-e89b-42d3-a456-4266141740${String(i).padStart(2, "0")}`;
      expect((await call("PUT", `/prefs/${id}`, prefs(id))).status).toBe(204);
    }
    const extra = "223e4567-e89b-42d3-a456-426614174000";
    expect((await call("PUT", `/prefs/${extra}`, prefs(extra))).status).toBe(429);
    const existing = "123e4567-e89b-42d3-a456-426614174000";
    expect((await call("PUT", `/prefs/${existing}`, prefs(existing))).status).toBe(204);
  });

  it("deletes prefs (public and admin)", async () => {
    await call("PUT", `/prefs/${ID}`, prefs());
    expect((await call("DELETE", `/prefs/${ID}`)).status).toBe(204);
    await call("PUT", `/prefs/${ID}`, prefs());
    expect((await call("DELETE", `/admin/prefs/${ID}`, undefined, "secret")).status).toBe(204);
    expect(await (await call("GET", "/admin/prefs", undefined, "secret")).json()).toEqual([]);
  });

  it("stores the pending queue", async () => {
    const ev = [{ kind: "episode", seriesId: "1", title: "X", detail: "5" }];
    expect((await call("PUT", `/admin/pending/${ID}`, ev, "secret")).status).toBe(204);
    expect(await (await call("GET", `/admin/pending/${ID}`, undefined, "secret")).json()).toEqual(ev);
  });

  it("also answers under /api (Pages Function on the app's own domain)", async () => {
    expect((await call("PUT", `/api/prefs/${ID}`, prefs())).status).toBe(204);
    expect((await call("GET", "/api/admin/prefs", undefined, "secret")).status).toBe(200);
  });

  it("answers CORS preflight for the app origin", async () => {
    const res = await call("OPTIONS", `/prefs/${ID}`);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example");
  });
});

describe("botão de atualizar", () => {
  const gh: { url: string; init: RequestInit }[] = [];
  beforeEach(() => {
    gh.length = 0;
    env.GH_DISPATCH_TOKEN = "ghtok";
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => (gh.push({ url, init }), new Response(null, { status: 204 })));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("pede ao GitHub para correr a atualização e guarda a hora", async () => {
    const res = await call("POST", "/api/refresh");
    expect(res.status).toBe(202);
    expect(gh).toHaveLength(1);
    expect(gh[0].url).toBe("https://api.github.com/repos/vizdatalab-studio/search-animes/actions/workflows/update.yml/dispatches");
    expect((gh[0].init.headers as Record<string, string>).Authorization).toBe("Bearer ghtok");
    expect(JSON.parse(gh[0].init.body as string)).toEqual({ ref: "main", inputs: { refresh: "true" } });
    const st = (await (await call("GET", "/api/refresh")).json()) as { last: string | null; nextAllowed: string | null };
    expect(st.last).not.toBeNull();
  });

  it("só deixa 1 pedido a cada 12 horas", async () => {
    await call("POST", "/api/refresh");
    const res = await call("POST", "/api/refresh");
    expect(res.status).toBe(429);
    expect(gh).toHaveLength(1);
  });

  it("diz 503 quando o token do GitHub não está configurado", async () => {
    env.GH_DISPATCH_TOKEN = undefined;
    expect((await call("POST", "/api/refresh")).status).toBe(503);
    expect(gh).toHaveLength(0);
  });

  it("diz 502 e não conta o pedido quando o GitHub recusa", async () => {
    vi.stubGlobal("fetch", async () => new Response("bad", { status: 401 }));
    expect((await call("POST", "/api/refresh")).status).toBe(502);
    const st = (await (await call("GET", "/api/refresh")).json()) as { last: string | null };
    expect(st.last).toBeNull();
  });
});
