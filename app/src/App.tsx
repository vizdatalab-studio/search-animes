import { useEffect, useMemo, useRef, useState } from "react";
import type { Catalog } from "../../shared/types";
import { GENRES } from "../../shared/config";
import { defaultFilters, filterSeries, genreTabs, serviceNames, type Filters as F } from "./lib/filter";
import { createStore } from "./lib/storage";
import { resumeNotifications, syncPrefs } from "./lib/push";
import { gl, t } from "./strings";
import { AnimeCard } from "./components/AnimeCard";
import { Detail } from "./components/Detail";
import { Filters } from "./components/Filters";
import { Settings } from "./components/Settings";
import { Grid, Heart, Logo, Moon, Sliders, Sun } from "./components/icons";

type Tab = "catalogo" | "favoritos" | "config";
const store = createStore(localStorage);
const PAGE = 60;

const animeFromUrl = () => new URLSearchParams(location.search).get("anime");

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab>("catalogo");
  const [detail, setDetail] = useState<string | null>(animeFromUrl());
  const [filters, setFilters] = useState<F>({ ...defaultFilters, genre: GENRES[0] });
  const [marks, setMarks] = useState(store.marks());
  const [settings, setSettings] = useState(store.settings());
  const [limit, setLimit] = useState(PAGE);
  const pushed = useRef(false);
  const [prefersLight, setPrefersLight] = useState(() => matchMedia("(prefers-color-scheme: light)").matches);

  const load = () => {
    setError(false);
    fetch("/catalog.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setCatalog)
      .catch(() => setError(true));
  };
  useEffect(load, []);
  useEffect(() => void resumeNotifications(store), []);

  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: light)");
    const on = () => setPrefersLight(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const theme = settings.theme === "auto" ? (prefersLight ? "claro" : "escuro") : settings.theme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "claro" ? "#faf7fb" : "#15121f");
  }, [theme]);

  // Voltar do Android/iPhone fecha os detalhes
  useEffect(() => {
    const onPop = () => {
      pushed.current = false;
      setDetail(animeFromUrl());
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  const open = (id: string) => {
    history.pushState(null, "", `?anime=${encodeURIComponent(id)}`);
    pushed.current = true;
    setDetail(id);
    scrollTo(0, 0);
  };
  const close = () => {
    if (pushed.current) {
      pushed.current = false;
      history.back();
    } else {
      history.replaceState(null, "", "/");
      setDetail(null);
    }
  };

  const series = catalog?.series ?? [];
  const tabs = useMemo(() => [...genreTabs(series, GENRES), "Todos"], [series]);
  const services = useMemo(() => serviceNames(series), [series]);
  const effective: F = tab === "favoritos" ? { ...filters, genre: "Todos", favoritesOnly: true } : filters;
  const list = useMemo(() => filterSeries(series, effective, marks), [series, effective, marks]);
  useEffect(() => setLimit(PAGE), [filters, tab]);

  const toggleFav = (id: string) => {
    store.toggleFav(id);
    setMarks(store.marks());
    syncPrefs(store).catch(() => {});
  };
  const toggleSeen = (id: string) => {
    store.toggleSeen(id);
    setMarks(store.marks());
  };

  const current = detail ? series.find((s) => s.id === detail) : undefined;
  const showDetail = !!current && tab !== "config";
  const title = tab === "config" ? t.settings : tab === "favoritos" ? t.favorites : filters.genre === "Todos" ? t.catalog : gl(filters.genre);
  const go = (k: Tab) => {
    setTab(k);
    if (detail) close();
  };

  return (
    <div className="app">
      <header className="top">
        <div className="brand"><Logo /><b>{t.appName}</b><span>· {t.where}</span></div>
        <div className="titlerow">
          <h1>{title}</h1>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {tab !== "config" && !showDetail && catalog && <span className="pill">{t.titles(list.length)}</span>}
            <button className="iconbtn" aria-label={theme === "escuro" ? t.toLight : t.toDark}
              onClick={() => { const s = { ...settings, theme: theme === "escuro" ? "claro" as const : "escuro" as const }; store.saveSettings(s); setSettings(s); }}>
              {theme === "escuro" ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
        {tab !== "config" && !showDetail && catalog && (
          <Filters f={filters} set={setFilters} genres={tab === "catalogo" ? tabs : null} services={services} />
        )}
      </header>

      <main className="content">
        {tab === "config" ? (
          <Settings store={store} settings={settings} onChange={setSettings} />
        ) : showDetail ? (
          <Detail s={current!} fav={marks.fav.has(current!.id)} seen={marks.seen.has(current!.id)} onBack={close}
            onFav={() => toggleFav(current!.id)} onSeen={() => toggleSeen(current!.id)} />
        ) : error ? (
          <div className="empty">{t.loadError}<br /><button className="btn more" onClick={load}>{t.retry}</button></div>
        ) : !catalog ? (
          <div className="empty" role="status">{t.loading}</div>
        ) : (
          <div className="list">
            {list.slice(0, limit).map((s) => (
              <AnimeCard key={s.id} s={s} fav={marks.fav.has(s.id)} seen={marks.seen.has(s.id)}
                onOpen={() => open(s.id)} onFav={() => toggleFav(s.id)} onSeen={() => toggleSeen(s.id)} />
            ))}
            {list.length > limit && <button className="btn more" onClick={() => setLimit(limit + PAGE)}>Mostrar mais</button>}
            {list.length === 0 && <div className="empty">{tab === "favoritos" && marks.fav.size === 0 ? t.noFavs : t.noResults}</div>}
            <p className="small">{t.updated(new Date(catalog.generatedAt).toLocaleString("pt-BR"))}</p>
          </div>
        )}
      </main>

      <nav className="nav" aria-label="Navegação">
        <button aria-current={tab === "catalogo" ? "page" : undefined} onClick={() => go("catalogo")}><Grid />{t.catalog}</button>
        <button aria-current={tab === "favoritos" ? "page" : undefined} onClick={() => go("favoritos")}><Heart />{t.favorites}</button>
        <button aria-current={tab === "config" ? "page" : undefined} onClick={() => go("config")}><Sliders />{t.settings}</button>
      </nav>
    </div>
  );
}
