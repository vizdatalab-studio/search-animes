import { useState } from "react";
import type { EventKind } from "../../../shared/types";
import { EVENT_KINDS } from "../../../shared/config";
import { disableNotifications, enableNotifications, isIos, isStandalone, pushSupported, syncPrefs } from "../lib/push";
import type { Settings as S, Store, Theme } from "../lib/storage";
import { t } from "../strings";
import { refreshMessage, requestRefresh } from "../lib/refresh";
import { Bell } from "./icons";

interface Props { store: Store; settings: S; onChange: (s: S) => void }

export function Settings({ store, settings, onChange }: Props) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = (s: S) => {
    store.saveSettings(s);
    onChange(s);
    syncPrefs(store).catch(() => setMsg(t.notifError));
  };
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    setRefreshMsg(refreshMessage(await requestRefresh()));
    setRefreshing(false);
  };
  const iosNeedsInstall = isIos() && !isStandalone();

  const toggleNotif = async () => {
    setBusy(true);
    setMsg(null);
    if (settings.notifications) await disableNotifications(store);
    else {
      const r = await enableNotifications(store);
      if (r === "denied") setMsg(t.notifDenied);
      if (r === "unsupported") setMsg(t.notifUnsupported);
      if (r === "error") setMsg(t.notifError);
    }
    onChange(store.settings());
    setBusy(false);
  };

  const themes: [Theme, string][] = [["escuro", t.themeDark], ["claro", t.themeLight], ["auto", t.themeAuto]];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <section className="panel">
        <h2>Catálogo</h2>
        <p>Procura títulos novos, episódios e dublagens, e envia os avisos. Pode ser pedido 1 vez a cada 12 horas.</p>
        <button className="btn primary" disabled={refreshing} onClick={refresh}>{refreshing ? "Pedindo…" : "Atualizar catálogo agora"}</button>
        {refreshMsg && <p role="status">{refreshMsg}</p>}
      </section>

      <section className="panel">
        <h2>{t.appearance}</h2>
        <div className="btnrow">
          {themes.map(([k, label]) => (
            <button key={k} className="btn" aria-pressed={settings.theme === k} onClick={() => save({ ...settings, theme: k })}>{label}</button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2><Bell />{t.notifications}</h2>
        {iosNeedsInstall ? (
          <p>{t.iosInstall}</p>
        ) : (
          <>
            <p>{settings.notifications ? t.notifOn : t.notifOff}</p>
            <button className={settings.notifications ? "btn" : "btn primary"} disabled={busy || !pushSupported()} onClick={toggleNotif}>
              {settings.notifications ? t.notifDisable : t.notifEnable}
            </button>
            {!pushSupported() && <p>{t.notifUnsupported}</p>}
            {msg && <p role="status">{msg}</p>}
          </>
        )}
      </section>

      <section className="panel" style={{ paddingTop: 4, paddingBottom: 4, gap: 0 }}>
        {EVENT_KINDS.map((k: EventKind) => (
          <div className="toggle-row" key={k}>
            <div>
              <span className="l" id={`l-${k}`}>{t.types[k][0]}</span>
              <span className="h">{t.types[k][1]}</span>
            </div>
            <button className="switch" role="switch" aria-checked={settings.types[k]} aria-labelledby={`l-${k}`}
              onClick={() => save({ ...settings, types: { ...settings.types, [k]: !settings.types[k] } })} />
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>{t.quietHours}</h2>
        <p>{t.quietHint}</p>
        <div className="times">
          <label>{t.from}<input type="time" value={settings.quiet.start} onChange={(e) => e.target.value && save({ ...settings, quiet: { ...settings.quiet, start: e.target.value } })} /></label>
          <label>{t.to}<input type="time" value={settings.quiet.end} onChange={(e) => e.target.value && save({ ...settings, quiet: { ...settings.quiet, end: e.target.value } })} /></label>
        </div>
      </section>
      <p className="small">{t.credits}</p>
    </div>
  );
}
