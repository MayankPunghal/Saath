import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { DEFAULT_INVITE, db, events, inviteText, cloud, exportGuestsCSV, exportJSON, familyCode, say, session, setSetting, setting, signOut } from "../store";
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
  const ev = events.value.find((e) => e.date) ?? events.value[0], gs = db.value.guests[0];
  const sample = ev && gs ? { g: gs, e: ev } : null;
  const put = (k: string, v: string) => { setSetting(k, v); say("Saved"); };
  return (
    <div class="page">
      <div class="top"><h1>Settings</h1></div>

      <div class="sect"><h2>Wedding</h2></div>
      <div class="card set">
      <Field label="Names"><input value={title} onInput={(e) => setTitle(e.currentTarget.value)} onBlur={() => title.trim() !== setting("title") && put("title", title.trim())} placeholder="Mayank & Riya" /></Field>
      <Field label="Wedding day"><input type="date" value={date} onInput={(e) => { setDate(e.currentTarget.value); put("date", e.currentTarget.value); }} /></Field>
      </div>

      <div class="sect"><h2>WhatsApp invite</h2></div>
      <div class="card set">
      <Field label="Message"><textarea rows={4} value={msg} onInput={(e) => setMsg(e.currentTarget.value)} onBlur={() => { const v = msg.trim() === DEFAULT_INVITE ? "" : msg.trim(); v !== setting("invite_msg") && put("invite_msg", v); }} /></Field>
      <p class="muted small" style={{ margin: "-6px 2px 12px" }}>Words in {"{ }"} are filled in for each guest: {"{name}, {event}, {when} (start time), {date}, {venue}, {couple}"}</p>
      {sample && <div class="preview"><div class="muted small">Preview for {sample.g.name}</div><p>{inviteText(sample.g, sample.e, msg)}</p></div>}
      </div>

      <div class="sect"><h2>Appearance</h2></div>
      <Seg value={theme} options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} onChange={(v) => { setT(v); setTheme(v); }} />

      <div class="sect"><h2>App</h2></div>
      <Install />

      <div class="sect"><h2>Backup</h2></div>
      <div class="actions"><button class="btn ghost small" onClick={exportGuestsCSV}><Icon n="download" size={18} />Guests (CSV)</button><button class="btn ghost small" onClick={exportJSON}><Icon n="download" size={18} />Everything (JSON)</button></div>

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
