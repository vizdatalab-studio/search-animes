import { it, expect } from "vitest";
import { fetchAnilist } from "./anilist";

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
