import { it, expect } from "vitest";
import { langFlags } from "./AnimeCard";
import { ser, wo } from "../../../scripts/catalog/fixtures";

it("only says 'idioma a confirmar' when some language is really unknown", () => {
  expect(langFlags(ser("1", { where: [wo({ dubPtBr: false, subPt: false })] })).unknown).toBe(false);
  expect(langFlags(ser("1", { where: [wo({ dubPtBr: null, subPt: false })] })).unknown).toBe(true);
  expect(langFlags(ser("1", { where: [] })).unknown).toBe(false);
});
