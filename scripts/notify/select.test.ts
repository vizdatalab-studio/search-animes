import { describe, it, expect } from "vitest";
import { selectFor, inQuietHours } from "./select";
import type { CatalogEvent, Prefs } from "../../shared/types";

const prefs = (over: Partial<Prefs> = {}): Prefs => ({
  id: "p1", subscription: {}, favorites: ["fav"],
  types: { dub: true, episode: true, "season-announced": true, "season-premiere": true, "new-series": true },
  quiet: { start: "23:00", end: "08:00" }, tz: "Europe/Lisbon", ...over,
});
const ev = (kind: CatalogEvent["kind"], seriesId: string): CatalogEvent => ({ kind, seriesId, title: seriesId });

describe("selectFor", () => {
  it("episode only for favorites", () => {
    expect(selectFor([ev("episode", "fav"), ev("episode", "other")], prefs())).toEqual([ev("episode", "fav")]);
    expect(selectFor([ev("season-premiere", "other"), ev("season-announced", "other")], prefs())).toEqual([]);
  });
  it("new-series and dub for everyone", () => {
    expect(selectFor([ev("new-series", "x"), ev("dub", "y")], prefs())).toHaveLength(2);
  });
  it("drops types switched off", () => {
    expect(selectFor([ev("new-series", "x"), ev("episode", "fav")], prefs({ types: { ...prefs().types, "new-series": false } }))).toEqual([ev("episode", "fav")]);
  });
});

describe("inQuietHours", () => {
  const q = { start: "23:00", end: "08:00" };
  it("quiet hours across midnight", () => {
    expect(inQuietHours(new Date("2026-12-10T02:00:00Z"), q, "Europe/Lisbon")).toBe(true);
    expect(inQuietHours(new Date("2026-12-10T23:00:00Z"), q, "Europe/Lisbon")).toBe(true);
    expect(inQuietHours(new Date("2026-12-10T08:00:00Z"), q, "Europe/Lisbon")).toBe(false);
    expect(inQuietHours(new Date("2026-12-10T22:59:00Z"), q, "Europe/Lisbon")).toBe(false);
  });
  it("uses the phone's time zone (summer time)", () => {
    expect(inQuietHours(new Date("2026-07-10T22:30:00Z"), q, "Europe/Lisbon")).toBe(true);
  });
  it("same-day window and empty window", () => {
    expect(inQuietHours(new Date("2026-12-10T13:00:00Z"), { start: "12:00", end: "14:00" }, "Europe/Lisbon")).toBe(true);
    expect(inQuietHours(new Date("2026-12-10T13:00:00Z"), { start: "00:00", end: "00:00" }, "Europe/Lisbon")).toBe(false);
  });
});
