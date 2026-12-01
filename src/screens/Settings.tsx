import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { DEFAULT_INVITE, cloud, exportGuestsCSV, importGuestsCSV, exportJSON, familyCode, say, session, setSetting, setting, signOut } from "../store";
import { Field, Icon, Seg, getTheme, setTheme } from "../ui";

// Chrome / Edge / Android fire this when the app can be installed; keep it for the Install button.
const installEvt = signal<{ prompt: () => Promise<{ outcome: string }> } | null>(null);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt.value = e as never; });
addEventListener("appinstalled", () => { installEvt.value = null; say("Installed"); });
const standalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

function Install() {
  if (standalone()) return <p class="muted">Installed on this device.</p>;
  if (installEvt.value) return <button class="btn" onClick={() => installEvt.value!.prompt()}><Icon n="download" />Install app</button>;
  return <p class="muted">{ios ? "Tap Share, then Add to Home Screen." : "Open the browser menu, then choose Install app or Add to Home screen."}</p>;
}

export function Settings() {
  const [theme, setT] = useState(getTheme()); const [code, setCode] = useState("");
  const [title, setTitle] = useState(setting("title")); const [date, setDate] = useState(setting("date")); const [msg, setMsg] = useState(setting("invite_msg") || DEFAULT_INVITE);
  return (
    <div class="page">
      <div class="top"><h1>Settings</h1></div>

      <div class="sect"><h2>Wedding</h2></div>
      <Field label="Names"><input value={title} onInput={(e) => setTitle(e.currentTarget.value)} onBlur={() => setSetting("title", title.trim())} placeholder="Mayank & Riya" /></Field>
      <Field label="Wedding day"><input type="date" value={date} onInput={(e) => { setDate(e.currentTarget.value); setSetting("date", e.currentTarget.value); }} /></Field>

      <div class="sect"><h2>WhatsApp invite</h2></div>
      <Field label="Message"><textarea rows={4} value={msg} onInput={(e) => setMsg(e.currentTarget.value)} onBlur={() => setSetting("invite_msg", msg.trim() === DEFAULT_INVITE ? "" : msg.trim())} /></Field>
      <p class="muted small" style={{ margin: "-6px 2px 0" }}>Fills in {"{name} {event} {when} {venue} {couple}"} for each guest.</p>

      <div class="sect"><h2>Appearance</h2></div>
      <Seg value={theme} options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} onChange={(v) => { setT(v); setTheme(v); }} />

      <div class="sect"><h2>App</h2></div>
      <Install />

      <div class="sect"><h2>Backup</h2></div>
      <div class="actions"><button class="btn ghost small" onClick={exportGuestsCSV}><Icon n="download" size={18} />Guests (CSV)</button><button class="btn ghost small" onClick={exportJSON}><Icon n="download" size={18} />Everything (JSON)</button></div>
      <label class="btn ghost small" style={{ cursor: "pointer" }}><Icon n="add" size={18} />Import guests (CSV)<input type="file" accept=".csv,text/csv" hidden onChange={async (e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (!f) return; try { const r = await importGuestsCSV(await f.text()); say(r.added + " guests added" + (r.skipped ? ", " + r.skipped + " already there" : "")); } catch (x) { say((x as Error).message); } }} /></label>

      {cloud && <>
        <div class="sect"><h2>Account</h2></div>
        <div class="list">
          <div class="row"><div class="grow"><div class="muted small">Signed in as</div><div class="name">{session.value?.username}</div></div><button class="btn small ghost" onClick={signOut}>Sign out</button></div>
          <div class="row"><div class="grow"><div class="muted small">Family code</div><div class="name">{code || "••••••"}</div></div><button class="btn small ghost" onClick={async () => setCode(code ? "" : await familyCode())}>{code ? "Hide" : "Show"}</button></div>
        </div>
      </>}
    </div>
  );
}
