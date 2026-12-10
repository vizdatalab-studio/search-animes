import { it, expect } from "vitest";
import { fetchAnilist, fetchAnilistCatalog } from "./anilist";

const page = (n: number, hasNext: boolean) =>
  new Response(JSON.stringify({ data: { Page: { pageInfo: { hasNextPage: hasNext }, media: [{ id: n }] } } }), { status: 200 });

it("pages until hasNextPage is false and retries after 429", async () => {
  const calls: number[] = [];
  let first = true;
  const fakeFetch = async (_u: string, init: any) => {
    const p = JSON.parse(init.body).variables.page;
    calls.push(p);
    if (p === 2 && first) {
      first = false;
      return new Response("", { status: 429, headers: { "Retry-After": "1" } });
    }
    return page(p, p < 3);
  };
  const waits: number[] = [];
  const out = await fetchAnilist(["Romance"], { fetch: fakeFetch as any, sleep: async (ms) => void waits.push(ms) });
  expect(out.map((m) => m.id)).toEqual([1, 2, 3]);
  expect(calls).toEqual([1, 2, 2, 3]);
  expect(waits).toContain(1000);
});

it("busca os géneros completos todos e os outros só pelos mais populares, sem repetir", async () => {
  const bodies: any[] = [];
  const fakeFetch = async (_u: string, init: any) => {
    const b = JSON.parse(init.body);
    bodies.push(b);
    const popular = b.query.includes("POPULARITY_DESC");
    const p = b.variables.page;
    // completos: ids 1,2 numa página; populares: sempre há mais página, ids 2,100+p
    const media = popular ? [{ id: 2 }, { id: 100 + p }] : [{ id: 1 }, { id: 2 }];
    return new Response(JSON.stringify({ data: { Page: { pageInfo: { hasNextPage: popular }, media } } }), { status: 200 });
  };
  const out = await fetchAnilistCatalog(["Romance"], ["Comedy", "Action"], 3, { fetch: fakeFetch as any, sleep: async () => {} });
  expect(out.map((m) => m.id).sort((a, b) => a - b)).toEqual([1, 2, 101, 102, 103]);
  const popularCalls = bodies.filter((b) => b.query.includes("POPULARITY_DESC"));
  expect(popularCalls).toHaveLength(6); // 3 páginas (limite) por género
  // genre_in da AniList exige todos os géneros: um pedido por género
  expect(popularCalls.map((b) => b.variables.genres)).toEqual([["Comedy"], ["Comedy"], ["Comedy"], ["Action"], ["Action"], ["Action"]]);
  expect(bodies.find((b) => !b.query.includes("POPULARITY_DESC")).variables.genres).toEqual(["Romance"]);
});
