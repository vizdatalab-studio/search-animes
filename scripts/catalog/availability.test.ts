import { describe, it, expect } from "vitest";
import { toWatchOptions, searchPage, type SAShow, type SAOption } from "./availability";

const opt = (over: Partial<SAOption> = {}): SAOption => ({
  service: { id: "crunchyroll", name: "Crunchyroll" },
  type: "subscription",
  link: "https://cr/x",
  audios: [{ language: "jpn" }],
  subtitles: [],
  ...over,
});
const show = (opts: SAOption[]): SAShow => ({ id: "1", title: "X", originalTitle: "X", firstAirYear: 2021, streamingOptions: { pt: opts } });

describe("toWatchOptions", () => {
  it("flags pt-BR dub", () => {
    expect(toWatchOptions(show([opt({ audios: [{ language: "jpn" }, { language: "por", region: "BRA" }] })]))[0].dubPtBr).toBe(true);
    expect(toWatchOptions(show([opt({ audios: [{ language: "jpn" }] })]))[0].dubPtBr).toBe(false);
    expect(toWatchOptions(show([opt({ audios: undefined as any })]))[0].dubPtBr).toBeNull();
  });

  it("does not guess when audio is Portuguese without region or list is empty", () => {
    expect(toWatchOptions(show([opt({ audios: [{ language: "por" }] })]))[0].dubPtBr).toBeNull();
    expect(toWatchOptions(show([opt({ audios: [] })]))[0].dubPtBr).toBeNull();
    expect(toWatchOptions(show([opt({ audios: [{ language: "por", region: "PRT" }] })]))[0].dubPtBr).toBe(false);
  });

  it("flags PT subtitles", () => {
    expect(toWatchOptions(show([opt({ subtitles: [{ closedCaptions: false, locale: { language: "por", region: "BRA" } }] })]))[0].subPt).toBe(true);
    expect(toWatchOptions(show([opt({ subtitles: [{ closedCaptions: false, locale: { language: "por" } }] })]))[0].subPt).toBe(true);
    expect(toWatchOptions(show([opt({ subtitles: [{ closedCaptions: false, locale: { language: "eng" } }] })]))[0].subPt).toBe(false);
    expect(toWatchOptions(show([opt({ subtitles: [] })]))[0].subPt).toBeNull();
  });

  it("keeps only streaming options and merges duplicates per service", () => {
    const out = toWatchOptions(
      show([
        opt({ audios: [{ language: "jpn" }] }),
        opt({ audios: [{ language: "por", region: "BRA" }], link: "https://cr/y" }),
        opt({ service: { id: "apple", name: "Apple TV" }, type: "buy" }),
      ]),
    );
    expect(out).toHaveLength(1);
    expect(out[0].dubPtBr).toBe(true);
  });

  it("converts expiresOn to ISO date", () => {
    expect(toWatchOptions(show([opt({ expiresOn: 1798761600 })]))[0].expiresOn).toBe("2027-01-01");
  });
});

describe("searchPage — erros", () => {
  it("inclui a mensagem do serviço no erro (ex. chave sem subscrição)", async () => {
    const f = (async () => new Response(JSON.stringify({ message: "You are not subscribed to this API." }), { status: 403 })) as unknown as typeof fetch;
    await expect(searchPage("k", undefined, f)).rejects.toThrow(/403.*not subscribed/);
  });
});
