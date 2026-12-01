// Bottom-sheet editors for every record type.
import { useState } from "preact/hooks";
import { db, heads, occupants, paidOf, remove, save, uid } from "./store";
import type { Booking, Event, Guest, Room } from "./types";
import { Avatar, Field, Icon, Pill, Seg, Sheet, confirmDel, inr, today, waLink } from "./ui";

const num = (v: string) => Math.max(0, parseInt(v.replace(/\D/g, ""), 10) || 0);
const useDraft = <T,>(init: T) => { const [d, setD] = useState(init); return [d, <K extends keyof T>(k: K, v: T[K]) => setD((p) => ({ ...p, [k]: v })), setD] as const; };

export const RSVP: [Guest["rsvp"], string][] = [["pending", "Waiting"], ["yes", "Coming"], ["maybe", "Maybe"], ["no", "No"]];
export const rsvpTone = (r: Guest["rsvp"]) => (r === "yes" ? "ok" : r === "no" ? "bad" : r === "maybe" ? "" : "mute");
export const GROUPS = ["Family", "Relatives", "Friends", "Work", "Neighbours"];

// ───────── Guest ─────────
export function GuestSheet({ guest, onClose }: { guest?: Guest; onClose: () => void }) {
  const [g, set] = useDraft<Guest>(guest ?? { id: uid(), name: "", phone: "", side: "both", grp: "", count: 1, rsvp: "pending", diet: "veg", room_id: null, notes: "" });
  const [inv, setInv] = useState(() => new Set(db.value.event_guests.filter((e) => e.guest_id === g.id).map((e) => e.event_id)));
  const events = [...db.value.events].sort((a, b) => a.date.localeCompare(b.date));
  const rooms = db.value.rooms;
  const submit = async () => {
    if (!g.name.trim()) return;
    await save("guests", { ...g, name: g.name.trim() });
    for (const e of events) {
      const row = db.value.event_guests.find((x) => x.event_id === e.id && x.guest_id === g.id);
      if (inv.has(e.id) && !row) await save("event_guests", { id: uid(), event_id: e.id, guest_id: g.id });
      if (!inv.has(e.id) && row) await remove("event_guests", row.id);
    }
    onClose();
  };
  return (
    <Sheet title={guest ? "Guest" : "New guest"} onClose={onClose} footer={<>
      {guest && <button class="btn danger" onClick={() => confirmDel(g.name) && (remove("guests", g.id), onClose())}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={submit}>Save</button></>}>
      <Field label="Name"><input value={g.name} onInput={(e) => set("name", e.currentTarget.value)} placeholder="e.g. Sharma family" autoFocus={!guest} /></Field>
      <Field label="Phone"><input type="tel" inputMode="tel" value={g.phone} onInput={(e) => set("phone", e.currentTarget.value)} placeholder="98xxxxxxxx" /></Field>
      {g.phone && <div class="actions"><a class="btn ghost small" href={"tel:" + g.phone}><Icon n="phone" size={16} />Call</a><a class="btn ghost small" href={waLink(g.phone)} target="_blank" rel="noopener">WhatsApp</a></div>}
      <Field label="Will come?"><Seg value={g.rsvp} options={RSVP} onChange={(v) => set("rsvp", v)} /></Field>
      <Field label="Side"><Seg value={g.side} options={[["bride", "Bride"], ["groom", "Groom"], ["both", "Both"]]} onChange={(v) => set("side", v)} /></Field>
      <div class="two">
        <Field label="Total people (with family)"><input inputMode="numeric" value={g.count} onInput={(e) => set("count", Math.max(1, num(e.currentTarget.value)))} /></Field>
        <Field label="Group"><input list="groups" value={g.grp} onInput={(e) => set("grp", e.currentTarget.value)} placeholder="Family…" /><datalist id="groups">{GROUPS.map((x) => <option value={x} />)}</datalist></Field>
      </div>
      <Field label="Food"><Seg value={g.diet} options={[["veg", "Veg"], ["nonveg", "Non-veg"], ["jain", "Jain"]]} onChange={(v) => set("diet", v)} /></Field>
      <Field label="Room">
        <select value={g.room_id ?? ""} onChange={(e) => set("room_id", e.currentTarget.value || null)}>
          <option value="">Not assigned</option>
          {rooms.map((r) => <option value={r.id}>{r.building ? r.building + " · " : ""}{r.name} ({occupants(r.id).filter((o) => o.id !== g.id).reduce((n, o) => n + o.count, 0)}/{r.beds})</option>)}
        </select>
      </Field>
      {events.length > 0 && <Field label="Invited to"><div class="checks">{events.map((e) => <button type="button" class={inv.has(e.id) ? "on" : ""} onClick={() => setInv((s) => { const n = new Set(s); n.has(e.id) ? n.delete(e.id) : n.add(e.id); return n; })}>{e.name}</button>)}</div></Field>}
      <Field label="Notes"><textarea rows={2} value={g.notes} onInput={(e) => set("notes", e.currentTarget.value)} placeholder="Needs ground floor, arriving by train…" /></Field>
    </Sheet>
  );
}

/** Paste a list, one guest per line: "Name, phone, people". */
export function BulkGuests({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState(""); const [side, setSide] = useState<Guest["side"]>("both"); const [grp, setGrp] = useState("");
  const rows = text.split("\n").map((l) => l.split(",").map((s) => s.trim())).filter((r) => r[0]);
  const submit = async () => { for (const [name, phone = "", n = ""] of rows) await save("guests", { id: uid(), name, phone, side, grp, count: Math.max(1, num(n)), rsvp: "pending", diet: "veg", room_id: null, notes: "" } as Guest); onClose(); };
  return (
    <Sheet title="Add many guests" onClose={onClose} footer={<button class="btn wide" onClick={submit} disabled={!rows.length}>Add {rows.length || ""} guests</button>}>
      <p class="muted small" style={{ marginBottom: 10 }}>One guest per line: <b>Name, phone, number of people</b>. Phone and number are optional. Paste from Notes or WhatsApp.</p>
      <Field label="Guests"><textarea rows={8} value={text} onInput={(e) => setText(e.currentTarget.value)} placeholder={"Sharma family, 9876543210, 5\nRohit Mehra, , 2\nBua ji"} /></Field>
      <Field label="Side for all"><Seg value={side} options={[["bride", "Bride"], ["groom", "Groom"], ["both", "Both"]]} onChange={setSide} /></Field>
      <Field label="Group for all"><input list="groups" value={grp} onInput={(e) => setGrp(e.currentTarget.value)} placeholder="Family…" /><datalist id="groups">{GROUPS.map((x) => <option value={x} />)}</datalist></Field>
    </Sheet>
  );
}

// ───────── Room (occupants + assign + edit) ─────────
export function RoomSheet({ room, onClose }: { room?: Room; onClose: () => void }) {
  const [r, set] = useDraft<Room>(room ?? { id: uid(), building: "", name: "", beds: 2, notes: "" });
  const [editing, setEditing] = useState(!room); const [q, setQ] = useState("");
  const occ = room ? occupants(room.id) : []; const used = heads(occ);
  const free = db.value.guests.filter((g) => !g.room_id && g.rsvp !== "no" && g.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(b.rsvp === "yes") - Number(a.rsvp === "yes"));
  const buildings = [...new Set(db.value.rooms.map((x) => x.building).filter(Boolean))];
  const assign = (g: Guest, id: string | null) => save("guests", { ...g, room_id: id });
  if (editing) return (
    <Sheet title={room ? "Edit room" : "New room"} onClose={onClose} footer={<>
      {room && <button class="btn danger" onClick={() => confirmDel(r.name) && (remove("rooms", r.id), onClose())}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={async () => { if (!r.name.trim()) return; await save("rooms", { ...r, name: r.name.trim(), building: r.building.trim() }); room ? setEditing(false) : onClose(); }}>Save</button></>}>
      <Field label="Building / hotel"><input list="blds" value={r.building} onInput={(e) => set("building", e.currentTarget.value)} placeholder="e.g. Hotel Sunrise" /><datalist id="blds">{buildings.map((b) => <option value={b} />)}</datalist></Field>
      <div class="two">
        <Field label="Room name / no."><input value={r.name} onInput={(e) => set("name", e.currentTarget.value)} placeholder="101" autoFocus /></Field>
        <Field label="Beds (people)"><input inputMode="numeric" value={r.beds} onInput={(e) => set("beds", Math.max(1, num(e.currentTarget.value)))} /></Field>
      </div>
      <Field label="Notes"><input value={r.notes} onInput={(e) => set("notes", e.currentTarget.value)} placeholder="AC, ground floor…" /></Field>
    </Sheet>
  );
  return (
    <Sheet title={`${room!.building ? room!.building + " · " : ""}${room!.name}`} onClose={onClose} footer={<button class="btn ghost wide" onClick={() => setEditing(true)}>Edit room</button>}>
      <div class="card" style={{ background: used > room!.beds ? "var(--bad-bg)" : undefined }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><b>{used} of {room!.beds} beds</b><span class="muted">{Math.max(0, room!.beds - used)} free</span></div>
        {room!.notes && <div class="muted small" style={{ marginTop: 4 }}>{room!.notes}</div>}
      </div>
      {occ.map((g) => <div class="row"><Avatar name={g.name} /><div class="grow"><div class="name">{g.name}</div><div class="muted small">{g.count} {g.count === 1 ? "person" : "people"}</div></div><button class="btn small ghost" onClick={() => assign(g, null)}>Remove</button></div>)}
      <div class="sect"><h2>Add a guest</h2></div>
      <div class="search"><Icon n="search" size={20} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Search unassigned guests" /></div>
      {free.length === 0 && <p class="muted small">No unassigned guests{q && " match"}.</p>}
      {free.slice(0, 30).map((g) => <button class="row" onClick={() => assign(g, room!.id)}><Avatar name={g.name} /><div class="grow"><div class="name">{g.name}</div><div class="muted small">{g.count} {g.count === 1 ? "person" : "people"} · {g.rsvp === "yes" ? "coming" : g.rsvp === "maybe" ? "maybe" : "not confirmed"}</div></div><Icon n="add" /></button>)}
    </Sheet>
  );
}

// ───────── Event ─────────
export function EventSheet({ event, onClose }: { event?: Event; onClose: () => void }) {
  const [e, set] = useDraft<Event>(event ?? { id: uid(), name: "", date: today(), start_time: "", end_time: "", venue: "", expected: 0, note: "" });
  return (
    <Sheet title={event ? "Edit event" : "New event"} onClose={onClose} footer={<>
      {event && <button class="btn danger" onClick={() => confirmDel(e.name) && (remove("events", e.id), onClose(), location.hash === "#/events/" + e.id && (location.hash = "/events"))}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={async () => { if (!e.name.trim()) return; await save("events", { ...e, name: e.name.trim() }); onClose(); }}>Save</button></>}>
      <Field label="Event"><input list="evn" value={e.name} onInput={(x) => set("name", x.currentTarget.value)} placeholder="Haldi, Sangeet, Mehendi, Wedding…" autoFocus={!event} />
        <datalist id="evn">{["Roka", "Mehendi", "Haldi", "Sangeet", "Baraat", "Wedding (Saaths)", "Reception", "Cocktail"].map((x) => <option value={x} />)}</datalist></Field>
      <Field label="Date"><input type="date" value={e.date} onInput={(x) => set("date", x.currentTarget.value)} /></Field>
      <div class="two">
        <Field label="Starts"><input type="time" value={e.start_time} onInput={(x) => set("start_time", x.currentTarget.value)} /></Field>
        <Field label="Ends"><input type="time" value={e.end_time} onInput={(x) => set("end_time", x.currentTarget.value)} /></Field>
      </div>
      <Field label="Venue"><input value={e.venue} onInput={(x) => set("venue", x.currentTarget.value)} placeholder="Where?" /></Field>
      <Field label="Expected people"><input inputMode="numeric" value={e.expected || ""} onInput={(x) => set("expected", num(x.currentTarget.value))} placeholder="e.g. 250" /></Field>
      <Field label="Plan / who does what"><textarea rows={4} value={e.note} onInput={(x) => set("note", x.currentTarget.value)} placeholder="Dress code, rituals, who handles what…" /></Field>
    </Sheet>
  );
}

// ───────── Booking (+ payments) ─────────
export const KINDS: [string, string][] = [["venue", "Venue"], ["stay", "Hotel / stay"], ["catering", "Catering"], ["decor", "Decor"], ["photo", "Photo / video"], ["music", "Music / DJ"], ["makeup", "Makeup"], ["pandit", "Pandit"], ["transport", "Transport"], ["other", "Other"]];
export function BookingSheet({ booking, eventId, onClose }: { booking?: Booking; eventId?: string; onClose: () => void }) {
  const [b, set] = useDraft<Booking>(booking ?? { id: uid(), kind: "venue", vendor: "", contact: "", phone: "", event_id: eventId ?? null, total: 0, status: "booked", due_date: "", notes: "" });
  const [amt, setAmt] = useState("");
  const pays = db.value.payments.filter((p) => p.booking_id === b.id);
  const paid = booking ? paidOf(b) : 0;
  const addPay = async () => { const a = num(amt); if (!a || !booking) return; await save("payments", { id: uid(), booking_id: b.id, amount: a, paid_on: today(), note: "" }); setAmt(""); };
  return (
    <Sheet title={booking ? "Booking" : "New booking"} onClose={onClose} footer={<>
      {booking && <button class="btn danger" onClick={() => confirmDel(b.vendor) && (remove("bookings", b.id), onClose())}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={async () => { if (!b.vendor.trim()) return; await save("bookings", { ...b, vendor: b.vendor.trim() }); onClose(); }}>Save</button></>}>
      <Field label="Vendor / place"><input value={b.vendor} onInput={(e) => set("vendor", e.currentTarget.value)} placeholder="e.g. Royal Caterers" autoFocus={!booking} /></Field>
      <div class="two">
        <Field label="Type"><select value={b.kind} onChange={(e) => set("kind", e.currentTarget.value)}>{KINDS.map(([v, l]) => <option value={v}>{l}</option>)}</select></Field>
        <Field label="For event"><select value={b.event_id ?? ""} onChange={(e) => set("event_id", e.currentTarget.value || null)}><option value="">Whole wedding</option>{db.value.events.map((x) => <option value={x.id}>{x.name}</option>)}</select></Field>
      </div>
      <div class="two">
        <Field label="Contact person"><input value={b.contact} onInput={(e) => set("contact", e.currentTarget.value)} /></Field>
        <Field label="Phone"><input type="tel" inputMode="tel" value={b.phone} onInput={(e) => set("phone", e.currentTarget.value)} /></Field>
      </div>
      {b.phone && <div class="actions"><a class="btn ghost small" href={"tel:" + b.phone}><Icon n="phone" size={16} />Call</a><a class="btn ghost small" href={waLink(b.phone)} target="_blank" rel="noopener">WhatsApp</a></div>}
      <Field label="Status"><Seg value={b.status} options={[["enquiry", "Enquiry"], ["booked", "Booked"], ["done", "Done"], ["cancelled", "Cancelled"]]} onChange={(v) => set("status", v)} /></Field>
      <div class="two">
        <Field label="Total amount (₹)"><input inputMode="numeric" value={b.total || ""} onInput={(e) => set("total", num(e.currentTarget.value))} /></Field>
        <Field label="Balance due by"><input type="date" value={b.due_date} onInput={(e) => set("due_date", e.currentTarget.value)} /></Field>
      </div>
      <Field label="Notes"><textarea rows={2} value={b.notes} onInput={(e) => set("notes", e.currentTarget.value)} /></Field>
      {booking ? <>
        <div class="sect"><h2>Payments</h2><Pill tone={paid >= b.total && b.total ? "ok" : ""}>{inr(paid)} paid · {inr(Math.max(0, b.total - paid))} pending</Pill></div>
        {pays.map((p) => <div class="row"><div class="grow"><b>{inr(p.amount)}</b> <span class="muted small">{p.paid_on}</span></div><button class="icon-btn" aria-label="Delete payment" onClick={() => remove("payments", p.id)}><Icon n="trash" size={18} /></button></div>)}
        <div class="actions"><input class="search" style={{ flex: 1, margin: 0, padding: "0 12px", border: "1px solid var(--line)" }} inputMode="numeric" value={amt} onInput={(e) => setAmt(e.currentTarget.value)} placeholder="Amount paid now (₹)" /><button class="btn" onClick={addPay}>Add</button></div>
      </> : <p class="muted small">Save the booking first, then record advance and later payments.</p>}
    </Sheet>
  );
}
