import type { Series } from "../../../shared/types";
import { t } from "../strings";
import { Check, Heart } from "./icons";

export function langFlags(s: Series) {
  const dub = s.where.some((w) => w.dubPtBr === true);
  const sub = s.where.some((w) => w.subPt === true);
  const anyUnknown = s.where.some((w) => w.dubPtBr === null || w.subPt === null);
  return { dub, sub, unknown: anyUnknown && !dub && !sub };
}

export function metaLine(s: Series) {
  return `${t.seasons(s.seasons)} · ${t.episodes(s.episodes)}`;
}

interface Props { s: Series; fav: boolean; seen: boolean; onOpen: () => void; onFav: () => void; onSeen: () => void }

export function AnimeCard({ s, fav, seen, onOpen, onFav, onSeen }: Props) {
  const f = langFlags(s);
  return (
    <article className="card">
      <button className="cover" onClick={onOpen} aria-label={`Ver detalhes de ${s.title}`}>
        {s.cover && <img src={s.cover} alt="" loading="lazy" />}
      </button>
      <div className="info">
        <button className="name" onClick={onOpen}>{s.title}</button>
        <span className="meta">{metaLine(s)}</span>
        <div className="tags">
          {f.dub && <span className="tag dub">{t.dubbed}</span>}
          {f.sub && <span className="tag sub">{t.subtitled}</span>}
          {f.unknown && <span className="tag unknown">{t.langUnknown}</span>}
          {s.status === "RELEASING" && <span className="tag airing">{t.airing}</span>}
          {s.where.length === 0 && <span className="tag off">{t.unavailable}</span>}
        </div>
        {s.where.length > 0 && <span className="svc">{t.on(s.where.map((w) => w.serviceName))}</span>}
      </div>
      <div className="actions">
        <button className="mark fav" aria-pressed={fav} aria-label={t.isFav} onClick={onFav}><Heart filled={fav} /></button>
        <button className="mark seen" aria-pressed={seen} aria-label={t.isSeen} onClick={onSeen}><Check /></button>
      </div>
    </article>
  );
}
