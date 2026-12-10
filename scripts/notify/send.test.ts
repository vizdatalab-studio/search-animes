import { describe, it, expect } from "vitest";
import { runNotify, type NotifyApi, type PushFn, fetchWithRetry } from "./send";
import type { CatalogEvent, Prefs } from "../../shared/types";

const prefs = (id: string, over: Partial<Prefs> = {}): Prefs => ({
  id, subscription: { endpoint: `https://push/${id}` }, favorites: ["fav"],
  types: { dub: true, episode: true, "season-announced": true, "season-premiere": true, "new-series": true },
  quiet: { start: "23:00", end: "08:00" }, tz: "Europe/Lisbon", ...over,
});
const ev = (kind: CatalogEvent["kind"], seriesId: string, detail?: string): CatalogEvent => ({ kind, seriesId, title: `T${seriesId}`, ...(detail ? { detail } : {}) });

function fakeApi(list: Prefs[]) {
  const pending = new Map<string, CatalogEvent[]>();
  const deleted: string[] = [];
  const api: NotifyApi = {
    listPrefs: async () => list.filter((p) => !deleted.includes(p.id)),
    getPending: async (id) => pending.get(id) ?? [],
    putPending: async (id, e) => void pending.set(id, e),
    deletePrefs: async (id) => void deleted.push(id),
  };
  return { api, pending, deleted };
}
function fakePush(failFor: Record<string, number> = {}) {
  const sent: { to: string; payload: any }[] = [];
  const push: PushFn = async (sub: any, payload) => {
    const code = failFor[sub.endpoint];
    if (code) throw Object.assign(new Error("push failed"), { statusCode: code });
    sent.push({ to: sub.endpoint, payload: JSON.parse(payload) });
  };
  return { push, sent };
}

describe("runNotify", () => {
  it("queues during quiet hours and flushes later", async () => {
    const { api, pending } = fakeApi([prefs("a")]);
    const { push, sent } = fakePush();
    await runNotify([ev("new-series", "1")], api, push, new Date("2026-12-10T02:00:00Z"));
    expect(sent).toHaveLength(0);
    expect(pending.get("a")).toHaveLength(1);
    await runNotify([ev("dub", "2", "Netflix")], api, push, new Date("2026-12-10T08:00:00Z"));
    expect(sent).toHaveLength(2);
    expect(pending.get("a") ?? []).toEqual([]);
  });

  it("groups many events", async () => {
    const { api } = fakeApi([prefs("a")]);
    const { push, sent } = fakePush();
    await runNotify([1, 2, 3, 4].map((i) => ev("new-series", String(i))), api, push, new Date("2026-12-10T12:00:00Z"));
    expect(sent).toHaveLength(1);
    expect(sent[0].payload.title).toBe("4 novidades");
  });

  it("writes pt-BR text with a link to the anime", async () => {
    const { api } = fakeApi([prefs("a")]);
    const { push, sent } = fakePush();
    await runNotify([ev("episode", "fav", "5")], api, push, new Date("2026-12-10T12:00:00Z"));
    expect(sent[0].payload).toEqual({ title: "Episódio novo", body: "Tfav: saiu o episódio 5.", url: "/?anime=fav" });
  });

  it("removes expired subscription and keeps sending to others", async () => {
    const { api, deleted } = fakeApi([prefs("a"), prefs("b")]);
    const { push, sent } = fakePush({ "https://push/a": 410 });
    await runNotify([ev("new-series", "1")], api, push, new Date("2026-12-10T12:00:00Z"));
    expect(deleted).toEqual(["a"]);
    expect(sent.map((s) => s.to)).toEqual(["https://push/b"]);
  });

  it("keeps the queue when every send fails", async () => {
    const { api, pending } = fakeApi([prefs("a")]);
    pending.set("a", [ev("new-series", "1")]);
    const { push } = fakePush({ "https://push/a": 502 });
    await runNotify([], api, push, new Date("2026-12-10T12:00:00Z"));
    expect(pending.get("a")).toHaveLength(1);
  });

  it("one broken record does not stop the others", async () => {
    const { api } = fakeApi([prefs("a", { tz: "Foo/Bar" }), prefs("b")]);
    const { push, sent } = fakePush();
    await runNotify([ev("new-series", "1")], api, push, new Date("2026-12-10T12:00:00Z"));
    expect(sent.map((s) => s.to)).toEqual(["https://push/b"]);
  });

  it("does nothing for people with no matching events", async () => {
    const { api } = fakeApi([prefs("a")]);
    const { push, sent } = fakePush();
    await runNotify([ev("episode", "other", "3")], api, push, new Date("2026-12-10T12:00:00Z"));
    expect(sent).toHaveLength(0);
  });
});

describe("fetchWithRetry", () => {
  it("tenta de novo quando o site responde 5xx (ex. 522 num domínio acabado de criar)", async () => {
    const codes = [522, 522, 200];
    let calls = 0;
    const f = (async () => new Response("x", { status: codes[calls++] })) as unknown as typeof fetch;
    const res = await fetchWithRetry("https://x/a", {}, f, 3, 0);
    expect(res.status).toBe(200);
    expect(calls).toBe(3);
  });
  it("não repete erros 4xx", async () => {
    let calls = 0;
    const f = (async () => (calls++, new Response("x", { status: 401 }))) as unknown as typeof fetch;
    const res = await fetchWithRetry("https://x/a", {}, f, 3, 0);
    expect(res.status).toBe(401);
    expect(calls).toBe(1);
  });
});
