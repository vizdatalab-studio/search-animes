import type { Filters as F } from "../lib/filter";
import { gl, t } from "../strings";
import { SearchIcon } from "./icons";

interface Props { f: F; set: (f: F) => void; genres: string[] | null; services: string[] }

export function Filters({ f, set, genres, services }: Props) {
  const chip = (label: string, on: boolean, flip: () => void) => (
    <button key={label} className="chip" aria-pressed={on} onClick={flip}>{label}</button>
  );
  const toggleService = (s: string) => set({ ...f, services: f.services.includes(s) ? f.services.filter((x) => x !== s) : [...f.services, s] });
  return (
    <>
      {genres && (
        <div className="genres noscroll" role="tablist" aria-label="Género">
          {genres.map((g) => (
            <button key={g} role="tab" aria-selected={f.genre === g} onClick={() => set({ ...f, genre: g })}>{gl(g)}</button>
          ))}
        </div>
      )}
      <label className="searchbox">
        <SearchIcon />
        <span className="sr-only">{t.search}</span>
        <input type="search" value={f.q} placeholder={t.search} onChange={(e) => set({ ...f, q: e.target.value })} />
      </label>
      <div className="chips noscroll">
        {chip(t.dubbed, f.dub, () => set({ ...f, dub: !f.dub }))}
        {chip(t.subtitled, f.sub, () => set({ ...f, sub: !f.sub }))}
        {services.map((s) => chip(s, f.services.includes(s), () => toggleService(s)))}
        {chip(t.onlyAvailable, f.onlyAvailable, () => set({ ...f, onlyAvailable: !f.onlyAvailable }))}
        {chip(t.hideSeen, f.hideSeen, () => set({ ...f, hideSeen: !f.hideSeen }))}
      </div>
    </>
  );
}
