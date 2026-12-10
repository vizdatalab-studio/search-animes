import { it, expect } from "vitest";
import { matchSeries } from "./match";
import type { SAShow } from "./availability";

const series = (id: string, title: string, year: number, altTitles: string[] = []) => ({ id, title, altTitles, year });
const sa = (id: string, title: string, firstAirYear: number, originalTitle = title): SAShow => ({ id, title, originalTitle, firstAirYear, streamingOptions: { pt: [] } });

it("matches by normalized title and year", () => {
  const m = matchSeries([series("a", "Horimiya", 2021)], [sa("old", "Horimiya", 2010), sa("new", "HORIMIYA", 2021)]);
  expect(m.get("a")?.id).toBe("new");
  const none = matchSeries([series("a", "Horimiya", 2021)], [sa("old", "Horimiya", 2010)]);
  expect(none.has("a")).toBe(false);
});

it("matches by altTitles and ignores accents and punctuation", () => {
  const m = matchSeries(
    [series("k", "Kaguya-sama: Love is War", 2019, ["Kaguya-sama wa Kokurasetai: Tensai-tachi no Renai Zunousen"])],
    [sa("x", "Kaguya-sama wa Kokurasetai – Tensai-tachi no Ren'ai Zunōsen", 2019, "かぐや様は告らせたい")],
  );
  expect(m.get("k")?.id).toBe("x");
});

it("accepts a one-year difference", () => {
  expect(matchSeries([series("a", "Toradora!", 2008)], [sa("t", "Toradora", 2009)]).get("a")?.id).toBe("t");
});
