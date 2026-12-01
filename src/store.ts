// All data lives in one signal. Cloud mode (VITE_SUPABASE_URL + VITE_SUPABASE_KEY set) syncs to Supabase with realtime;
// otherwise it runs on this browser's localStorage so the app works before a backend exists.
import { computed, signal } from "@preact/signals";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { DB, Table, Booking } from "./types";

const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "";
const KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? "";
export const cloud = !!(URL && KEY);
const TABLES: Table[] = ["rooms", "guests", "events", "event_guests", "bookings", "payments", "tasks"];
const LS = "saath-db";

const empty = (): DB => ({ rooms: [], guests: [], events: [], event_guests: [], bookings: [], payments: [], tasks: [] });
function cached(): DB { try { return { ...empty(), ...JSON.parse(localStorage.getItem(LS) || "{}") }; } catch { return empty(); } }
const persist = () => { try { localStorage.setItem(LS, JSON.stringify(db.value)); } catch { /* private mode */ } };

export const db = signal<DB>(cached());
export const toast = signal("");
let tt = 0;
export const say = (m: string) => { toast.value = m; clearTimeout(tt); tt = window.setTimeout(() => (toast.value = ""), 4000); };

const sb: SupabaseClient | null = cloud ? createClient(URL, KEY, { auth: { persistSession: false } }) : null;

async function pull(t: Table) {
  const { data, error } = await sb!.from(t).select("*");
  if (error) return say("Offline or sync problem: " + error.message);
  db.value = { ...db.value, [t]: data }; persist();
}
export async function load() {
  if (!sb) return;
  await Promise.all(TABLES.map(pull));
  sb.channel("saath").on("postgres_changes", { event: "*", schema: "public" }, (p) => pull(p.table as Table)).subscribe();
}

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

// ───────── derived ─────────
export const guests = computed(() => [...db.value.guests].sort((a, b) => a.name.localeCompare(b.name)));
export const events = computed(() => [...db.value.events].sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time)));
export const heads = (gs: { count: number }[]) => gs.reduce((n, g) => n + g.count, 0);
export const paidOf = (b: Booking) => db.value.payments.filter((p) => p.booking_id === b.id).reduce((n, p) => n + p.amount, 0);
export const pendingOf = (b: Booking) => (b.status === "cancelled" ? 0 : Math.max(0, b.total - paidOf(b)));
export const invitedTo = (eventId: string) => {
  const ids = new Set(db.value.event_guests.filter((e) => e.event_id === eventId).map((e) => e.guest_id));
  return db.value.guests.filter((g) => ids.has(g.id));
};
export const occupants = (roomId: string) => db.value.guests.filter((g) => g.room_id === roomId);
