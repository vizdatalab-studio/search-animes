import type { Series } from "../../../shared/types";
import { t } from "../strings";
import { metaLine } from "./AnimeCard";
import { Back } from "./icons";

const when = (unix: number) =>
  new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(unix * 1000));

interface Props { s: Series; fav: boolean; seen: boolean; onBack: () => void; onFav: () => void; onSeen: () => void }

export function Detail({ s, fav, seen, onBack, onFav, onSeen }: Props) {
  return (
    <section className="detail">
      <button className="back" onClick={onBack}><Back />{t.back}</button>
      <div className="hero">
        <div className="img">{s.cover && <img src={s.cover} alt={`Capa de ${s.title}`} />}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
          <h2>{s.title}</h2>
          <span className="meta">{metaLine(s)}</span>
          {s.nextEpisode && <span className="airingtxt">{t.nextEpisode(s.nextEpisode.episode, when(s.nextEpisode.airingAt))}</span>}
          {s.upcomingSeason && <span className="airingtxt">{t.upcoming}{s.upcomingSeason.startDate ? ` (${s.upcomingSeason.startDate})` : ""}</span>}
        </div>
      </div>
      <div className="btnrow">
        <button className="btn" aria-pressed={fav} onClick={onFav}>{fav ? t.isFav : t.addFav}</button>
        <button className="btn" aria-pressed={seen} onClick={onSeen}>{seen ? t.isSeen : t.markSeen}</button>
      </div>
      <h3>{t.watchWhere}</h3>
      {s.where.length === 0 && <p className="small">{t.unavailable}.</p>}
      {s.where.map((w) => (
        <div className="watch" key={w.service}>
          <div className="row">
            <strong>{w.serviceName}</strong>
            <a className="open" href={w.link} target="_blank" rel="noopener noreferrer">{t.open}</a>
          </div>
          <div className="langs">
            <span>{w.dubPtBr === true ? t.dubYes : w.dubPtBr === false ? t.dubNo : t.dubUnknown}</span>
            <span>{w.subPt === true ? t.subYes : w.subPt === false ? t.subNo : t.subUnknown}</span>
          </div>
        </div>
      ))}
      <p className="small">{t.credits}</p>
    </section>
  );
}
