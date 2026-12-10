// Botão "Atualizar catálogo": pede ao servidor da app que corra a atualização no GitHub.
const WORKER_URL = (import.meta.env.VITE_WORKER_URL as string | undefined) ?? "/api";

export type RefreshResult = { kind: "ok" } | { kind: "wait"; nextAllowed: string } | { kind: "off" } | { kind: "error" };

export async function requestRefresh(): Promise<RefreshResult> {
  try {
    const res = await fetch(`${WORKER_URL}/refresh`, { method: "POST" });
    if (res.status === 202) return { kind: "ok" };
    if (res.status === 429) return { kind: "wait", nextAllowed: ((await res.json()) as { nextAllowed: string }).nextAllowed };
    if (res.status === 503) return { kind: "off" };
    return { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

export function refreshMessage(r: RefreshResult, timeZone?: string): string {
  switch (r.kind) {
    case "ok":
      return "Pedido feito! Em uns 5 minutos, feche e abra a app para ver o catálogo novo.";
    case "wait": {
      const d = new Date(r.nextAllowed);
      const day = d.toLocaleDateString("pt-BR", { timeZone, day: "2-digit", month: "2-digit" });
      const time = d.toLocaleTimeString("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit" });
      const when = `${day} às ${time}`;
      return `O catálogo foi atualizado há pouco. Dá para pedir de novo a partir de ${when}.`;
    }
    case "off":
      return "A atualização pela app ainda não está configurada.";
    default:
      return "Não deu para pedir a atualização. Tente de novo mais tarde.";
  }
}
