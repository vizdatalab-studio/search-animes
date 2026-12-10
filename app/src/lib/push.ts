import type { Prefs } from "../../../shared/types";
import { TZ } from "../../../shared/config";
import type { Store } from "./storage";

const WORKER_URL = (import.meta.env.VITE_WORKER_URL as string | undefined) ?? "/api";
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!WORKER_URL && !!VAPID;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

function keyBytes(base64: string): Uint8Array {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

/** Envia Favoritos e Ajustes ao serviço, se as notificações estiverem ligadas. */
export async function syncPrefs(store: Store): Promise<void> {
  if (!pushSupported() || !store.settings().notifications) return;
  const sub = await currentSubscription();
  if (!sub) return;
  const s = store.settings();
  const body: Prefs = {
    id: store.deviceId(),
    subscription: sub.toJSON(),
    favorites: [...store.marks().fav],
    types: s.types,
    quiet: s.quiet,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || TZ,
  };
  const res = await fetch(`${WORKER_URL}/prefs/${body.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`prefs ${res.status}`);
}

/** Ao abrir a app: se as notificações estão ligadas, garante a subscrição (pode ter sido renovada ou apagada) e reenvia. */
export async function resumeNotifications(store: Store): Promise<boolean> {
  if (!pushSupported() || !store.settings().notifications) return true;
  try {
    if (Notification.permission !== "granted") return false;
    const reg = await navigator.serviceWorker.ready;
    if (!(await reg.pushManager.getSubscription()))
      await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) as BufferSource });
    await syncPrefs(store);
    return true;
  } catch {
    return false;
  }
}

export type EnableResult = "ok" | "denied" | "unsupported" | "error";

export async function enableNotifications(store: Store): Promise<EnableResult> {
  if (!pushSupported()) return "unsupported";
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return "denied";
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) as BufferSource }));
    if (!sub) return "error";
    store.saveSettings({ ...store.settings(), notifications: true });
    await syncPrefs(store);
    return "ok";
  } catch {
    return "error";
  }
}

export async function disableNotifications(store: Store): Promise<void> {
  store.saveSettings({ ...store.settings(), notifications: false });
  try {
    const sub = await currentSubscription();
    await sub?.unsubscribe();
    if (WORKER_URL) await fetch(`${WORKER_URL}/prefs/${store.deviceId()}`, { method: "DELETE" });
  } catch {
    // sem ligação: o processo apaga subscrições expiradas sozinho
  }
}
