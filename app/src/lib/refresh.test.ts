import { describe, it, expect } from "vitest";
import { refreshMessage } from "./refresh";

describe("refreshMessage", () => {
  it("confirma o pedido", () => {
    expect(refreshMessage({ kind: "ok" })).toMatch(/5 minutos/);
  });
  it("diz a hora a partir da qual pode tentar de novo, no fuso do telemóvel", () => {
    const m = refreshMessage({ kind: "wait", nextAllowed: "2026-12-10T22:05:00Z" }, "Europe/Lisbon");
    expect(m).toMatch(/10\/12 às 22:05/);
  });
  it("avisa quando ainda não está configurado", () => {
    expect(refreshMessage({ kind: "off" })).toMatch(/configurad/);
  });
});
