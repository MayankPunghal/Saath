import { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { signal } from "@preact/signals";
import { toast } from "./store";

// ───────── nav (hash router) ─────────
export const route = signal(location.hash.slice(1) || "/");
addEventListener("hashchange", () => (route.value = location.hash.slice(1) || "/"));
export const go = (p: string) => { location.hash = p; };
export const back = () => history.back();

// ───────── format ─────────
export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
export const today = () => new Date().toISOString().slice(0, 10);
export const daysTo = (iso: string) => Math.round((new Date(iso + "T00:00:00").getTime() - new Date(today() + "T00:00:00").getTime()) / 864e5);
export const fmtDate = (iso: string) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "Date not set");
export const fmtTime = (t: string) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
export const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
const HUES = [345, 28, 160, 210, 270, 12, 95, 320];
export const hue = (s: string) => HUES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
export const waLink = (phone: string) => "https://wa.me/" + (phone.replace(/\D/g, "").length === 10 ? "91" : "") + phone.replace(/\D/g, "");

// ───────── icons (Material paths) ─────────
const P: Record<string, string> = {
  home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  people: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
  event: "M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z",
  card: "M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z",
  bed: "M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z",
  add: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
  search: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  phone: "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z",
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  trash: "M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z",
  back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z",
  pin: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z",
  clock: "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z",
};
export function Icon({ n, size = 22 }: { n: string; size?: number }) {
  return <svg class="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
}
export function Logo({ size = 36 }: { size?: number }) {
  return <img src="logo.svg" alt="Saath" width={size} height={size} style={{ borderRadius: size * 0.23 }} />;
}

// ───────── primitives ─────────
export const Avatar = ({ name, size = 40 }: { name: string; size?: number }) => (
  <div class="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue(name)} 45% 88%)`, color: `hsl(${hue(name)} 55% 28%)` }}>{initials(name)}</div>
);
export const Pill = ({ tone = "", children }: { tone?: string; children: ComponentChildren }) => <span class={"pill " + tone}>{children}</span>;
export const Progress = ({ value, max }: { value: number; max: number }) => <div class="bar"><i style={{ transform: `scaleX(${max ? Math.min(1, value / max) : 0})` }} /></div>;
export const Empty = ({ title, hint }: { title: string; hint: string }) => <div class="empty"><div class="t-title">{title}</div><div class="muted">{hint}</div></div>;

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div class="seg" role="radiogroup">{options.map(([v, l]) => <button type="button" key={v} role="radio" aria-checked={v === value} class={v === value ? "on" : ""} onClick={() => onChange(v)}>{l}</button>)}</div>;
}
export function Field({ label, children }: { label: string; children: ComponentChildren }) {
  return <label class="field"><span>{label}</span>{children}</label>;
}

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ComponentChildren; footer?: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  // Focus the first empty text box once the slide-up settles (autoFocus is dropped during the animation).
  useEffect(() => { const t = setTimeout(() => ref.current?.querySelector<HTMLInputElement>("input[autofocus], input:not([type]):placeholder-shown")?.focus(), 320); return () => clearTimeout(t); }, []);
  return (
    <div class="scrim" ref={ref} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet" role="dialog" aria-label={title}>
        <div class="sheet-head"><h2>{title}</h2><button class="icon-btn" aria-label="Close" onClick={onClose}><Icon n="close" /></button></div>
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export const Toast = () => <div class="toast-host" aria-live="polite">{toast.value && <div class="toast">{toast.value}</div>}</div>;
export const Fab = ({ onClick, label }: { onClick: () => void; label: string }) => <button class="fab" onClick={onClick} aria-label={label}><Icon n="add" /><span>{label}</span></button>;
export const confirmDel = (what: string) => confirm(`Delete ${what}? This cannot be undone.`);
