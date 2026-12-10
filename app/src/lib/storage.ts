import type { EventKind, QuietHours } from "../../../shared/types";
import { DEFAULT_QUIET } from "../../../shared/config";
import type { Marks } from "./filter";

export type Theme = "escuro" | "claro" | "auto";
export interface Settings {
  theme: Theme;
  notifications: boolean;
  types: Record<EventKind, boolean>;
  quiet: QuietHours;
}
interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

const DEFAULT_SETTINGS: Settings = {
  theme: "auto",
  notifications: false,
  types: { dub: true, episode: true, "season-announced": true, "season-premiere": true, "new-series": true },
  quiet: DEFAULT_QUIET,
};

const read = <T>(kv: KV, k: string, fallback: T): T => {
  try {
    const v = kv.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));
}

/** Favoritos, Já vi, Ajustes e id do telemóvel, guardados só neste aparelho. */
export function createStore(kv: KV) {
  const fav = new Set(read<string[]>(kv, "ns.fav", []));
  const seen = new Set(read<string[]>(kv, "ns.seen", []));
  const toggle = (set: Set<string>, key: string, id: string) => {
    if (set.has(id)) set.delete(id);
    else set.add(id);
    kv.setItem(key, JSON.stringify([...set]));
  };
  return {
    marks: (): Marks => ({ fav: new Set(fav), seen: new Set(seen) }),
    toggleFav: (id: string) => toggle(fav, "ns.fav", id),
    toggleSeen: (id: string) => toggle(seen, "ns.seen", id),
    deviceId(): string {
      let id = kv.getItem("ns.device");
      if (!id) {
        id = uuid();
        kv.setItem("ns.device", id);
      }
      return id;
    },
    settings: (): Settings => {
      const s = read<Partial<Settings>>(kv, "ns.settings", {});
      return { ...DEFAULT_SETTINGS, ...s, types: { ...DEFAULT_SETTINGS.types, ...(s.types ?? {}) } };
    },
    saveSettings: (s: Settings) => kv.setItem("ns.settings", JSON.stringify(s)),
  };
}
export type Store = ReturnType<typeof createStore>;
