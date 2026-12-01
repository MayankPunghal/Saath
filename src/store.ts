// All data lives in one signal. Cloud mode (VITE_SUPABASE_URL + VITE_SUPABASE_KEY set) syncs to Supabase with realtime
// behind a username + password login; otherwise it runs on this browser's localStorage so the app works with no backend.
import { computed, signal } from "@preact/signals";
import { createClient, RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Booking, DB, Event, Guest, Room, Table } from "./types";

const SB_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "";
const KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? "";
export const cloud = !!(SB_URL && KEY);
const TABLES: Table[] = ["settings", "rooms", "guests", "events", "event_guests", "bookings", "payments", "tasks"];
const LS = "saath-db";

const empty = (): DB => ({ settings: [], rooms: [], guests: [], events: [], event_guests: [], bookings: [], payments: [], tasks: [] });
function cached(): DB { try { return { ...empty(), ...JSON.parse(localStorage.getItem(LS) || "{}") }; } catch { return empty(); } }
const persist = () => { try { localStorage.setItem(LS, JSON.stringify(db.value)); } catch { /* private mode */ } };

export const db = signal<DB>(cloud ? empty() : cached());
export const toast = signal("");
export const toastUndo = signal<(() => void) | null>(null);
let tt = 0;
export const say = (m: string, undo?: () => void) => {
  toast.value = m; toastUndo.value = undo ?? null; clearTimeout(tt);
  tt = window.setTimeout(() => { toast.value = ""; toastUndo.value = null; }, undo ? 5000 : 2500);
};

// ───────── auth (username + password; the username is stored as a private email-shaped id) ─────────
const sb: SupabaseClient | null = cloud ? createClient(SB_URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "saath-auth" } }) : null;
export const session = signal<{ username: string } | null>(null);
export const booting = signal(cloud);
/** False until the first pull from Supabase finishes, so screens can show a skeleton instead of a false empty state. */
export const ready = signal(!cloud);
let ch: RealtimeChannel | null = null;
const emailOf = (u: string) => u.trim().toLowerCase() + "@saath.app";
export const validUser = (u: string) => /^[a-z0-9._-]{3,24}$/.test(u.trim().toLowerCase());

async function pull(t: Table) {
  const { data, error } = await sb!.from(t).select("*");
  if (error) return say("Sync problem: " + error.message);
  db.value = { ...db.value, [t]: data }; persist();
}
async function start() {
  await Promise.all(TABLES.map(pull)); ready.value = true;
  ch?.unsubscribe();
  ch = sb!.channel("saath").on("postgres_changes", { event: "*", schema: "public" }, (p) => pull(p.table as Table)).subscribe();
}
export function init() {
  if (!sb) return;
  sb.auth.onAuthStateChange((ev, s) => {
    session.value = s ? { username: (s.user.email ?? "").split("@")[0] } : null; booting.value = false;
    if (s && (ev === "INITIAL_SESSION" || ev === "SIGNED_IN")) setTimeout(start, 0);
    if (!s) { ready.value = false; ch?.unsubscribe(); ch = null; db.value = empty(); persist(); }
  });
}
export async function signIn(u: string, p: string) {
  const { error } = await sb!.auth.signInWithPassword({ email: emailOf(u), password: p });
  if (error) throw new Error(/invalid login/i.test(error.message) ? "Wrong username or password" : error.message);
}
export async function signUp(u: string, p: string, code: string) {
  const { data, error } = await sb!.auth.signUp({ email: emailOf(u), password: p });
  if (error && !/registered/i.test(error.message)) throw new Error(error.message);
  if (error) await signIn(u, p).catch((e: Error) => { throw new Error(/confirm/i.test(e.message) ? "This username was started while Confirm email was on. Pick another username, or delete it in Supabase > Authentication > Users" : "That username is taken"); }); // a failed earlier attempt may have left the account behind
  else if (!data.session) throw new Error("In Supabase turn off Authentication > Sign In / Providers > Email > Confirm email");
  const { error: e2 } = await sb!.rpc("join_family", { p_code: code.trim(), p_uname: u.trim().toLowerCase() });
  if (e2) { await sb!.auth.signOut(); throw new Error(e2.message); }
  await start();
}
export const signOut = () => sb?.auth.signOut();
export async function familyCode(): Promise<string> { const { data } = await sb!.rpc("family_code"); return (data as string) ?? ""; }

// ───────── writes ─────────
export const uid = () => crypto.randomUUID();

export async function save<T extends { id: string }>(t: Table, row: T) {
  const rows = db.value[t] as { id: string }[];
  const next = rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row];
  db.value = { ...db.value, [t]: next } as DB; persist();
  if (sb) { const { error } = await sb.from(t).upsert(row); if (error) say(error.message); }
}

/** Mirrors the SQL foreign keys (cascade / set null) on local state. */
export async function remove(t: Table, id: string) {
  const s = { ...db.value, [t]: (db.value[t] as { id: string }[]).filter((r) => r.id !== id) } as DB;
  if (t === "guests") s.event_guests = s.event_guests.filter((r) => r.guest_id !== id);
  if (t === "events") { s.event_guests = s.event_guests.filter((r) => r.event_id !== id); s.tasks = s.tasks.filter((r) => r.event_id !== id); s.bookings = s.bookings.map((b) => (b.event_id === id ? { ...b, event_id: null } : b)); }
  if (t === "bookings") s.payments = s.payments.filter((p) => p.booking_id !== id);
  if (t === "rooms") s.guests = s.guests.map((g) => (g.room_id === id ? { ...g, room_id: null } : g));
  db.value = s; persist();
  if (sb) { const { error } = await sb.from(t).delete().eq("id", id); if (error) say(error.message); }
}

// ───────── settings (key/value) ─────────
export const setting = (k: string) => db.value.settings.find((s) => s.id === k)?.value ?? "";
export const setSetting = (k: string, value: string) => save("settings", { id: k, value });

// ───────── derived ─────────
export const guests = computed(() => [...db.value.guests].sort((a, b) => a.name.localeCompare(b.name)));
export const events = computed(() => [...db.value.events].sort((a, b) => (a.date || "9").concat(a.start_time).localeCompare((b.date || "9").concat(b.start_time))));
export const heads = (gs: { count: number }[]) => gs.reduce((n, g) => n + g.count, 0);
export const paidOf = (b: Booking) => db.value.payments.filter((p) => p.booking_id === b.id).reduce((n, p) => n + p.amount, 0);
export const pendingOf = (b: Booking) => (b.status === "cancelled" ? 0 : Math.max(0, b.total - paidOf(b)));
export const invitedTo = (eventId: string) => {
  const ids = new Set(db.value.event_guests.filter((e) => e.event_id === eventId).map((e) => e.guest_id));
  return db.value.guests.filter((g) => ids.has(g.id));
};
export const occupants = (roomId: string) => db.value.guests.filter((g) => g.room_id === roomId);

// ───────── WhatsApp invite ─────────
export const DEFAULT_INVITE = "Namaste {name}, the {event} function is set to start on {when} at {venue}. Please come and join us in celebrating the same. {couple}";
export function inviteText(g: Guest, e: Event, tpl?: string): string {
  const when = [e.date && new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }), e.start_time && fmtT(e.start_time)].filter(Boolean).join(", ");
  const v: Record<string, string> = { name: g.name, event: e.name, when, venue: e.venue, couple: setting("title") ? "- " + setting("title") : "" };
  return (tpl || setting("invite_msg") || DEFAULT_INVITE).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "").replace(/ (at|on) (?=[.,]|\s|$)/g, " ").replace(/\s+([.,])/g, "$1").replace(/\s{2,}/g, " ").trim();
}
const fmtT = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
export const waUrl = (phone: string, text = "") => { const d = phone.replace(/\D/g, ""); return `https://wa.me/${d.length === 10 ? "91" + d : d}${text ? "?text=" + encodeURIComponent(text) : ""}`; };

// ───────── room auto-fill ─────────
/** Plans rooms for confirmed guests with none: biggest parties first, tightest fit, never mixing bride and groom side in one room. */
export function planRooms(): { plan: { guest: Guest; room: Room }[]; left: Guest[] } {
  const rooms = db.value.rooms, free = new Map(rooms.map((r) => [r.id, r.beds - heads(occupants(r.id))]));
  const side = new Map<string, Guest["side"]>(rooms.map((r) => [r.id, occupants(r.id).find((o) => o.side !== "both")?.side ?? "both"]));
  const todo = db.value.guests.filter((g) => !g.room_id && g.rsvp === "yes").sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const plan: { guest: Guest; room: Room }[] = [], left: Guest[] = [];
  for (const g of todo) {
    const fits = rooms.filter((r) => (free.get(r.id) ?? 0) >= g.count && (g.side === "both" || side.get(r.id) === "both" || side.get(r.id) === g.side))
      .sort((a, b) => (free.get(a.id)! - g.count) - (free.get(b.id)! - g.count) || a.building.localeCompare(b.building) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    const r = fits[0];
    if (!r) { left.push(g); continue; }
    free.set(r.id, free.get(r.id)! - g.count); if (g.side !== "both" && side.get(r.id) === "both") side.set(r.id, g.side);
    plan.push({ guest: g, room: r });
  }
  return { plan, left };
}

// ───────── backup ─────────
function download(name: string, text: string, type: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
export const exportJSON = () => download(`saath-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(db.value, null, 2), "application/json");
export function exportGuestsCSV() {
  const q = (s: unknown) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const rows = [["Name", "Phone", "Side", "Group", "People", "Coming", "Food", "Room", "Notes"], ...guests.value.map((g) => { const r = db.value.rooms.find((x) => x.id === g.room_id); return [g.name, g.phone, g.side, g.grp, g.count, g.rsvp, g.diet, r ? `${r.building} ${r.name}`.trim() : "", g.notes]; })];
  download("saath-guests.csv", rows.map((r) => r.map(q).join(",")).join("\n"), "text/csv");
}
