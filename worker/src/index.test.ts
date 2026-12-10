import { describe, it, expect, beforeEach } from "vitest";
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
