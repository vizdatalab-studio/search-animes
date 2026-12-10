import { describe, it, expect } from "vitest";
import { filterSeries, defaultFilters, serviceNames } from "./filter";
import { ser, wo } from "../../../scripts/catalog/fixtures";

const list = [
  ser("1", { title: "Kaguya-sama: Love is War", altTitles: ["Kaguya-sama wa Kokurasetai"], genres: ["Romance", "Comedy"], where: [wo({ dubPtBr: true, subPt: true })] }),
  ser("2", { title: "Horimiya", genres: ["Romance", "Slice of Life"], where: [wo({ service: "netflix", serviceName: "Netflix", dubPtBr: false, subPt: true })] }),
  ser("3", { title: "Pokémon", genres: ["Adventure"], where: [wo({ dubPtBr: null, subPt: null })] }),
  ser("4", { title: "Ano Hi Mita Hana", genres: ["Drama", "Romance"], where: [] }),
];
const marks = { fav: new Set(["2"]), seen: new Set(["1"]) };
const run = (o: Partial<typeof defaultFilters>) => filterSeries(list, { ...defaultFilters, genre: "Todos", ...o }, marks).map((s) => s.id);

describe("filterSeries", () => {
  it("search ignores accents and case and looks in altTitles", () => {
    expect(run({ q: "POKEMON" })).toEqual(["3"]);
    expect(run({ q: "kokurasetai" })).toEqual(["1"]);
  });
  it("filters by genre", () => {
    expect(run({ genre: "Romance" })).toEqual(["2", "1", "4"]);
  });
  it("puts unavailable titles last", () => {
    expect(run({}).at(-1)).toBe("4");
  });
  it("combines filters with AND", () => {
    expect(run({ dub: true })).toEqual(["1"]);
    expect(run({ sub: true, services: ["Netflix"] })).toEqual(["2"]);
    expect(run({ favoritesOnly: true })).toEqual(["2"]);
    expect(run({ hideSeen: true, genre: "Romance" })).toEqual(["2", "4"]);
    expect(run({ onlyAvailable: true, genre: "Romance" })).toEqual(["2", "1"]);
  });
  it("lists the services present in the catalog", () => {
    expect(serviceNames(list)).toEqual(["Crunchyroll", "Netflix"]);
  });
});
