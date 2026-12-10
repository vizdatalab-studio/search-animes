import { describe, it, expect } from "vitest";
import { createStore } from "./storage";

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }

describe("storage", () => {
  it("persists favorites and watched marks", () => {
    const mem = new Mem();
    const a = createStore(mem);
    a.toggleFav("1"); a.toggleSeen("2");
    const b = createStore(mem);
    expect(b.marks().fav.has("1")).toBe(true);
    expect(b.marks().seen.has("2")).toBe(true);
    b.toggleFav("1");
    expect(createStore(mem).marks().fav.has("1")).toBe(false);
  });
  it("creates the device id once", () => {
    const mem = new Mem();
    const id = createStore(mem).deviceId();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(createStore(mem).deviceId()).toBe(id);
  });
  it("keeps settings with defaults", () => {
    const mem = new Mem();
    const s = createStore(mem);
    expect(s.settings().quiet).toEqual({ start: "23:00", end: "08:00" });
    expect(s.settings().theme).toBe("auto");
    s.saveSettings({ ...s.settings(), theme: "claro" });
    expect(createStore(mem).settings().theme).toBe("claro");
  });
});
