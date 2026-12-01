// Bottom-sheet editors for every record type.
import { useState } from "preact/hooks";
import { bedsFreeFor, db, heads, inRoom, occupants, paidOf, remove, save, staysOn, uid, waUrl } from "./store";
import type { Booking, Contact as Person, Event, Guest, Room } from "./types";
import { Avatar, Field, Icon, Pill, Seg, Sheet, confirmDel, inr, today } from "./ui";

const dm = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
/** "12 Feb – 16 Feb", "from 12 Feb", "until 16 Feb" or "" when the guest has no dates. */
export const stayText = (g: Guest) => g.arrive && g.depart ? `${dm(g.arrive)} – ${dm(g.depart)}` : g.arrive ? `from ${dm(g.arrive)}` : g.depart ? `until ${dm(g.depart)}` : "";
const num = (v: string) => Math.max(0, parseInt(v.replace(/\D/g, ""), 10) || 0);
const useDraft = <T,>(init: T) => { const [d, setD] = useState(init); return [d, <K extends keyof T>(k: K, v: T[K]) => setD((p) => ({ ...p, [k]: v })), setD] as const; };
const Contact = ({ phone }: { phone: string }) => phone ? <div class="actions"><a class="btn ghost small" href={"tel:" + phone}><Icon n="phone" size={18} />Call</a><a class="btn ghost small" href={waUrl(phone)} target="_blank" rel="noopener"><Icon n="send" size={18} />WhatsApp</a></div> : null;

export const RSVP: [Guest["rsvp"], string][] = [["yes", "Coming"], ["pending", "Waiting"], ["maybe", "Maybe"], ["no", "No"]];
export const NEXT_RSVP: Record<Guest["rsvp"], Guest["rsvp"]> = { pending: "yes", yes: "maybe", maybe: "no", no: "pending" };
export const rsvpTone = (r: Guest["rsvp"]) => (r === "yes" ? "ok" : r === "no" ? "bad" : r === "maybe" ? "warn" : "");
export const rsvpLabel = (r: Guest["rsvp"]) => (r === "pending" ? "Waiting" : r === "no" ? "No" : RSVP.find(([v]) => v === r)![1]);
export const GROUPS = ["Family", "Relatives", "Friends", "Work", "Neighbours"];

// ───────── Guest ─────────
export function GuestSheet({ guest, onClose }: { guest?: Guest; onClose: () => void }) {
  const [g, set] = useDraft<Guest>(guest ?? { id: uid(), name: "", phone: "", side: "both", grp: "", count: 1, rsvp: "yes", diet: "veg", room_id: null, notes: "" });
  const [inv, setInv] = useState(() => new Set(db.value.event_guests.filter((e) => e.guest_id === g.id).map((e) => e.event_id)));
  const events = [...db.value.events].sort((a, b) => a.date.localeCompare(b.date));
  const badDates = !!(g.arrive && g.depart && g.depart <= g.arrive);
  const submit = async () => {
    if (!g.name.trim() || badDates) return;
    await save("guests", { ...g, name: g.name.trim() });
    for (const e of events) {
      const row = db.value.event_guests.find((x) => x.event_id === e.id && x.guest_id === g.id);
      if (inv.has(e.id) && !row) await save("event_guests", { id: uid(), event_id: e.id, guest_id: g.id });
      if (!inv.has(e.id) && row) await remove("event_guests", row.id);
    }
    onClose();
  };
  return (
    <Sheet title={guest ? g.name || "Guest" : "New guest"} onClose={onClose} footer={<>
      {guest && <button class="btn danger" aria-label="Delete guest" onClick={() => confirmDel(g.name) && (remove("guests", g.id), onClose())}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={submit}>Save</button></>}>
      <Field label="Name"><input value={g.name} onInput={(e) => set("name", e.currentTarget.value)} placeholder="Sharma family" /></Field>
      <Field label="Phone"><input type="tel" inputMode="tel" value={g.phone} onInput={(e) => set("phone", e.currentTarget.value)} /></Field>
      <Contact phone={g.phone} />
      <Field label="Coming?"><Seg value={g.rsvp} options={RSVP} onChange={(v) => set("rsvp", v)} /></Field>
      <div class="two">
        <Field label="People"><input inputMode="numeric" value={g.count} onInput={(e) => set("count", Math.max(1, num(e.currentTarget.value)))} /></Field>
        <Field label="Group"><input list="groups" value={g.grp} onInput={(e) => set("grp", e.currentTarget.value)} /><datalist id="groups">{GROUPS.map((x) => <option value={x} />)}</datalist></Field>
      </div>
      <div class="two">
        <Field label="Arrives"><input type="date" value={g.arrive ?? ""} onInput={(e) => set("arrive", e.currentTarget.value)} /></Field>
        <Field label="Leaves"><input type="date" value={g.depart ?? ""} min={g.arrive || undefined} onInput={(e) => set("depart", e.currentTarget.value)} /></Field>
      </div>
      {badDates && <p class="err" role="alert">Leaving day must be after arrival day.</p>}
      <Field label="Room">
        <select value={g.room_id ?? ""} onChange={(e) => set("room_id", e.currentTarget.value || null)}>
          <option value="">None</option>
          {db.value.rooms.map((r) => { const f = bedsFreeFor(r, g); return <option value={r.id}>{r.building ? r.building + " · " : ""}{r.name} · {f >= g.count ? `${f} of ${r.beds} beds free` : f > 0 ? `only ${f} bed${f === 1 ? "" : "s"} free` : "full on these dates"}</option>; })}
        </select>
      </Field>
      <details class="more"><summary>More</summary>
        <Field label="Food"><Seg value={g.diet} options={[["veg", "Veg"], ["nonveg", "Non-veg"], ["jain", "Jain"]]} onChange={(v) => set("diet", v)} /></Field>
        {events.length > 0 && <Field label="Invited to"><div class="checks">{events.map((e) => <button type="button" class={inv.has(e.id) ? "on" : ""} onClick={() => setInv((s) => { const n = new Set(s); n.has(e.id) ? n.delete(e.id) : n.add(e.id); return n; })}>{e.name}</button>)}</div></Field>}
        <Field label="Notes"><textarea rows={2} value={g.notes} onInput={(e) => set("notes", e.currentTarget.value)} /></Field>
      </details>
    </Sheet>
  );
}

/** Paste a list, one guest per line: "Name, phone, people". */
export function BulkGuests({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState(""); const [side, setSide] = useState<Guest["side"]>("both"); const [grp, setGrp] = useState("");
  const rows = text.split("\n").map((l) => l.split(",").map((s) => s.trim())).filter((r) => r[0]);
  const submit = async () => { for (const [name, phone = "", n = ""] of rows) await save("guests", { id: uid(), name, phone, side, grp, count: Math.max(1, num(n)), rsvp: "pending", diet: "veg", room_id: null, notes: "" } as Guest); onClose(); };
  return (
    <Sheet title="Add many" onClose={onClose} footer={<button class="btn wide" onClick={submit} disabled={!rows.length}>Add {rows.length || ""}</button>}>
      <Field label="One per line: name, phone, people"><textarea rows={8} value={text} onInput={(e) => setText(e.currentTarget.value)} placeholder={"Sharma family, 9876543210, 5\nRohit Mehra, , 2"} /></Field>
      <Field label="Group"><input list="groups" value={grp} onInput={(e) => setGrp(e.currentTarget.value)} /><datalist id="groups">{GROUPS.map((x) => <option value={x} />)}</datalist></Field>
    </Sheet>
  );
}

// ───────── Room (occupants + assign + edit) ─────────
export function RoomSheet({ room, day = "", onClose }: { room?: Room; day?: string; onClose: () => void }) {
  const [r, set] = useDraft<Room>(room ?? { id: uid(), building: "", name: "", beds: 2, notes: "" });
  const [editing, setEditing] = useState(!room); const [q, setQ] = useState("");
  const occ = room ? [...occupants(room.id)].sort((a, b) => (a.arrive || "").localeCompare(b.arrive || "")) : []; const used = room ? heads(inRoom(room.id, day)) : 0;
  const now = today(), dayName = day ? new Date(day + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "";
  const free = db.value.guests.filter((g) => !g.room_id && g.rsvp !== "no" && g.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(b.rsvp === "yes") - Number(a.rsvp === "yes"));
  const buildings = [...new Set(db.value.rooms.map((x) => x.building).filter(Boolean))];
  const assign = (g: Guest, id: string | null) => save("guests", { ...g, room_id: id });
  if (editing) return (
    <Sheet title={room ? "Edit room" : "New room"} onClose={onClose} footer={<>
      {room && <button class="btn danger" aria-label="Delete room" onClick={() => confirmDel(r.name) && (remove("rooms", r.id), onClose())}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={async () => { if (!r.name.trim()) return; await save("rooms", { ...r, name: r.name.trim(), building: r.building.trim() }); room ? setEditing(false) : onClose(); }}>Save</button></>}>
      <Field label="Building"><input list="blds" value={r.building} onInput={(e) => set("building", e.currentTarget.value)} placeholder="Hotel Sunrise" /><datalist id="blds">{buildings.map((b) => <option value={b} />)}</datalist></Field>
      <div class="two">
        <Field label="Room"><input value={r.name} onInput={(e) => set("name", e.currentTarget.value)} placeholder="101" /></Field>
        <Field label="Beds"><input inputMode="numeric" value={r.beds} onInput={(e) => set("beds", Math.max(1, num(e.currentTarget.value)))} /></Field>
      </div>
      <Field label="Notes"><input value={r.notes} onInput={(e) => set("notes", e.currentTarget.value)} /></Field>
    </Sheet>
  );
  return (
    <Sheet title={`${room!.building ? room!.building + " · " : ""}${room!.name}`} onClose={onClose} footer={<button class="btn ghost wide" onClick={() => setEditing(true)}>Edit room</button>}>
      <p style={{ marginBottom: 8 }}><b>{used} of {room!.beds}</b> beds used{dayName && ` on ${dayName}`}{used > room!.beds ? <> <Pill tone="bad">Over by {used - room!.beds}</Pill></> : <span class="muted"> · {room!.beds - used} free</span>}{room!.notes && <span class="muted"> · {room!.notes}</span>}</p>
      {occ.length > 0 && <div class="list">{occ.map((g) => { const gone = !!g.depart && g.depart <= now, here = staysOn(g, now) && !!(g.arrive || g.depart); return (
        <div class="row" style={gone ? { opacity: 0.6 } : undefined}><Avatar name={g.name} size={36} /><div class="grow"><div class="name">{g.name}</div><div class="muted small">{[`${g.count} ${g.count === 1 ? "person" : "people"}`, stayText(g), gone && "left"].filter(Boolean).join(" · ")}</div></div>
          {here ? <button class="btn small ghost" onClick={() => save("guests", { ...g, depart: now })}>Checked out</button> : <button class="btn small ghost" onClick={() => assign(g, null)}>Remove</button>}</div>); })}</div>}
      <div class="field-head" style={{ margin: "8px 2px 6px" }}><span>Add guests to this room</span></div>
      <div class="search"><Icon n="search" size={20} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Search guests without a room" aria-label="Search guests without a room" /></div>
      {free.length === 0 ? <p class="muted small">Everyone has a room.</p> : <div class="list">{free.slice(0, 30).map((g) => { const fits = bedsFreeFor(room!, g) >= g.count; return <button class="row" onClick={() => assign(g, room!.id)}><Avatar name={g.name} size={36} /><div class="grow"><div class="name">{g.name}</div><div class="muted small">{[`${g.count} ${g.count === 1 ? "person" : "people"}`, stayText(g), g.rsvp === "yes" ? "coming" : g.rsvp === "maybe" ? "maybe" : "not confirmed"].filter(Boolean).join(" · ")}</div>{!fits && <div class="small" style={{ color: "var(--bad)", fontWeight: 700 }}>Too many for these dates</div>}</div><Icon n="add" /></button>; })}</div>}
    </Sheet>
  );
}

// ───────── Event ─────────
export function EventSheet({ event, onClose }: { event?: Event; onClose: () => void }) {
  const [e, set] = useDraft<Event>(event ?? { id: uid(), name: "", date: today(), start_time: "", end_time: "", venue: "", expected: 0, note: "" });
  return (
    <Sheet title={event ? "Edit event" : "New event"} onClose={onClose} footer={<>
      {event && <button class="btn danger" aria-label="Delete event" onClick={() => confirmDel(e.name) && (remove("events", e.id), onClose(), location.hash.endsWith(e.id) && (location.hash = "/events"))}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={async () => { if (!e.name.trim()) return; await save("events", { ...e, name: e.name.trim() }); onClose(); }}>Save</button></>}>
      <Field label="Event"><input list="evn" value={e.name} onInput={(x) => set("name", x.currentTarget.value)} placeholder="Haldi, Sangeet, Wedding…" />
        <datalist id="evn">{["Haldi", "Mehendi", "Sangeet", "Bhaat", "Lagan", "Mael", "Nikasi", "Wedding", "Reception"].map((x) => <option value={x} />)}</datalist></Field>
      <Field label="Date"><input type="date" value={e.date} onInput={(x) => set("date", x.currentTarget.value)} /></Field>
      <div class="two">
        <Field label="Start"><input type="time" value={e.start_time} onInput={(x) => set("start_time", x.currentTarget.value)} /></Field>
        <Field label="End"><input type="time" value={e.end_time} onInput={(x) => set("end_time", x.currentTarget.value)} /></Field>
      </div>
      <Field label="Venue"><input value={e.venue} onInput={(x) => set("venue", x.currentTarget.value)} /></Field>
      <Field label="Expected people"><input inputMode="numeric" value={e.expected || ""} onInput={(x) => set("expected", num(x.currentTarget.value))} /></Field>
      <Field label="Plan"><textarea rows={4} value={e.note} onInput={(x) => set("note", x.currentTarget.value)} placeholder="Dress code, rituals, who handles what" /></Field>
    </Sheet>
  );
}

// ───────── Booking (+ payments) ─────────
export const KINDS: [string, string][] = [["venue", "Venue"], ["stay", "Stay"], ["catering", "Catering"], ["decor", "Decor"], ["photo", "Photo & video"], ["music", "Music"], ["makeup", "Makeup"], ["pandit", "Pandit"], ["transport", "Transport"], ["other", "Other"]];
export const kindName = (k: string) => KINDS.find(([v]) => v === k)?.[1] ?? "Other";
export function BookingSheet({ booking, eventId, onClose }: { booking?: Booking; eventId?: string; onClose: () => void }) {
  const [b, set] = useDraft<Booking>(booking ?? { id: uid(), kind: "venue", vendor: "", contact: "", phone: "", event_id: eventId ?? null, total: 0, status: "booked", due_date: "", notes: "" });
  const [amt, setAmt] = useState("");
  const [people, setPeople] = useState<Person[]>(() => booking?.contacts?.length ? booking.contacts : booking && (booking.contact || booking.phone) ? [{ name: booking.contact, phone: booking.phone }] : [{ name: "", phone: "" }]);
  const editPerson = (i: number, k: keyof Person, v: string) => setPeople((p) => p.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const pays = db.value.payments.filter((p) => p.booking_id === b.id);
  const paid = booking ? paidOf(b) : 0;
  const addPay = async () => { const a = num(amt); if (!a || !booking) return; await save("payments", { id: uid(), booking_id: b.id, amount: a, paid_on: today(), note: "" }); setAmt(""); };
  return (
    <Sheet title={booking ? b.vendor || "Booking" : "New booking"} onClose={onClose} footer={<>
      {booking && <button class="btn danger" aria-label="Delete booking" onClick={() => confirmDel(b.vendor) && (remove("bookings", b.id), onClose())}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={async () => { if (!b.vendor.trim()) return; const c = people.filter((p) => p.name.trim() || p.phone.trim()); await save("bookings", { ...b, vendor: b.vendor.trim(), contacts: c, contact: c[0]?.name ?? "", phone: c[0]?.phone ?? "" }); onClose(); }}>Save</button></>}>
      <Field label="Vendor"><input value={b.vendor} onInput={(e) => set("vendor", e.currentTarget.value)} placeholder="Royal Caterers" /></Field>
      <div class="two">
        <Field label="Type"><select value={b.kind} onChange={(e) => set("kind", e.currentTarget.value)}>{KINDS.map(([v, l]) => <option value={v}>{l}</option>)}</select></Field>
        <Field label="Event"><select value={b.event_id ?? ""} onChange={(e) => set("event_id", e.currentTarget.value || null)}><option value="">Whole wedding</option>{db.value.events.map((x) => <option value={x.id}>{x.name}</option>)}</select></Field>
      </div>
      <div class="people"><div class="field-head"><span>People to call</span><button class="link" onClick={() => setPeople((p) => [...p, { name: "", phone: "" }])}>Add person</button></div>
      {people.map((p, i) => (
        <div class="contact" key={i}>
          <input class="grow" value={p.name} onInput={(e) => editPerson(i, "name", e.currentTarget.value)} placeholder="Name" aria-label="Contact name" />
          <input class="tel" type="tel" inputMode="tel" value={p.phone} onInput={(e) => editPerson(i, "phone", e.currentTarget.value)} placeholder="Phone" aria-label="Contact phone" />
          {p.phone ? <a class="icon-btn" href={"tel:" + p.phone} aria-label={"Call " + (p.name || p.phone)}><Icon n="phone" size={20} /></a> : null}
          {p.phone ? <a class="icon-btn" href={waUrl(p.phone)} target="_blank" rel="noopener" aria-label={"WhatsApp " + (p.name || p.phone)}><Icon n="send" size={20} /></a> : null}
          {people.length > 1 ? <button class="icon-btn" aria-label="Remove contact" onClick={() => setPeople((x) => x.filter((_, j) => j !== i))}><Icon n="close" size={18} /></button> : null}
        </div>))}</div>
      <Field label="Status"><Seg value={b.status} options={[["enquiry", "Enquiry"], ["booked", "Booked"], ["done", "Done"], ["cancelled", "Cancelled"]]} onChange={(v) => set("status", v)} /></Field>
      <div class="two">
        <Field label="Total ₹"><input inputMode="numeric" value={b.total || ""} onInput={(e) => set("total", num(e.currentTarget.value))} /></Field>
        <Field label="Pay balance by"><input type="date" value={b.due_date} onInput={(e) => set("due_date", e.currentTarget.value)} /></Field>
      </div>
      {booking ? <>
        <div class="field-head" style={{ marginBottom: 6 }}><span>Payments</span><Pill tone={paid >= b.total && b.total ? "ok" : "warn"}>{inr(paid)} paid · {inr(Math.max(0, b.total - paid))} left</Pill></div>
        {pays.length > 0 && <div class="list">{pays.map((p) => <div class="row"><div class="grow"><b>{inr(p.amount)}</b> <span class="muted small">{p.paid_on}</span></div><button class="icon-btn" aria-label="Delete payment" onClick={() => remove("payments", p.id)}><Icon n="trash" size={18} /></button></div>)}</div>}
        <div class="actions"><label class="search grow" style={{ margin: 0 }}><input inputMode="numeric" value={amt} onInput={(e) => setAmt(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && addPay()} placeholder="Paid now ₹" aria-label="Amount paid now" /></label><button class="btn" onClick={addPay}>Add</button></div>
      </> : <p class="muted small">Save first, then record advance and other payments.</p>}
      <Field label="Notes"><textarea rows={2} value={b.notes} onInput={(e) => set("notes", e.currentTarget.value)} /></Field>
    </Sheet>
  );
}
