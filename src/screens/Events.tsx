import { useState } from "preact/hooks";
import { db, events, heads, invitedTo, paidOf, pendingOf, remove, save, uid } from "../store";
import type { Booking, Event } from "../types";
import { BookingSheet, EventSheet, KINDS, rsvpTone } from "../forms";
import { Avatar, Empty, Fab, Icon, Pill, Progress, back, daysTo, fmtDate, fmtTime, go, inr } from "../ui";

export const evMoney = (id: string) => {
  const bs = db.value.bookings.filter((b) => b.event_id === id && b.status !== "cancelled");
  return { bs, total: bs.reduce((n, b) => n + b.total, 0), paid: bs.reduce((n, b) => n + paidOf(b), 0), pending: bs.reduce((n, b) => n + pendingOf(b), 0) };
};
export const when = (iso: string) => { if (!iso) return ""; const d = daysTo(iso); return d === 0 ? "Today" : d === 1 ? "Tomorrow" : d > 0 ? `in ${d} days` : `${-d}d ago`; };

export function EventCard({ e }: { e: Event }) {
  const inv = invitedTo(e.id), m = evMoney(e.id), tasks = db.value.tasks.filter((t) => t.event_id === e.id);
  const hc = heads(inv);
  return (
    <button class="card tap" onClick={() => go("/events/" + e.id)}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><h3>{e.name}</h3><Pill tone={daysTo(e.date) < 0 ? "mute" : ""}>{when(e.date)}</Pill></div>
      <div class="meta">
        <span><Icon n="event" size={15} />{fmtDate(e.date)}</span>
        {e.start_time && <span><Icon n="clock" size={15} />{fmtTime(e.start_time)}{e.end_time && " – " + fmtTime(e.end_time)}</span>}
        {e.venue && <span><Icon n="pin" size={15} />{e.venue}</span>}
      </div>
      <div class="meta" style={{ marginTop: 8 }}>
        <span><Icon n="people" size={15} /><b>{hc}</b>{e.expected ? ` / ${e.expected}` : ""} people</span>
        <span><Icon n="card" size={15} />{m.bs.length} {m.bs.length === 1 ? "booking" : "bookings"}</span>
        {tasks.length > 0 && <span><Icon n="check" size={15} />{tasks.filter((t) => t.done).length}/{tasks.length} tasks</span>}
      </div>
      {m.total > 0 && <div style={{ marginTop: 10 }}><Progress value={m.paid} max={m.total} /><div class="meta" style={{ marginTop: 4, justifyContent: "space-between" }}><span>{inr(m.paid)} paid</span><span style={{ color: m.pending ? "var(--warn)" : "var(--ok)", fontWeight: 700 }}>{m.pending ? inr(m.pending) + " pending" : "All paid"}</span></div></div>}
    </button>
  );
}

export function Events() {
  const [sheet, setSheet] = useState(false);
  return (
    <div class="page">
      <div class="top"><div style={{ flex: 1 }}><h1>Events</h1><div class="sub">{events.value.length} functions planned</div></div></div>
      {events.value.length === 0 ? <Empty title="No events yet" hint="Add Mehendi, Haldi, Sangeet, the wedding day…" /> : events.value.map((e) => <EventCard key={e.id} e={e} />)}
      <Fab label="Event" onClick={() => setSheet(true)} />
      {sheet && <EventSheet onClose={() => setSheet(false)} />}
    </div>
  );
}

export function EventDetail({ id }: { id: string }) {
  const e = db.value.events.find((x) => x.id === id);
  const [edit, setEdit] = useState(false); const [bk, setBk] = useState<Booking | null | undefined>(undefined);
  const [txt, setTxt] = useState(""); const [who, setWho] = useState("");
  if (!e) return <div class="page"><button class="btn ghost" onClick={back}>Back</button><Empty title="Event not found" hint="It may have been deleted." /></div>;
  const inv = invitedTo(id), m = evMoney(id), tasks = db.value.tasks.filter((t) => t.event_id === id);
  const coming = inv.filter((g) => g.rsvp === "yes");
  const inviteAll = async () => { for (const g of db.value.guests) if (g.rsvp !== "no" && !inv.some((x) => x.id === g.id)) await save("event_guests", { id: uid(), event_id: id, guest_id: g.id }); };
  const addTask = async () => { if (!txt.trim()) return; await save("tasks", { id: uid(), event_id: id, text: txt.trim(), assignee: who.trim(), done: false }); setTxt(""); };
  return (
    <div class="page">
      <div class="top"><button class="icon-btn" aria-label="Back" onClick={back}><Icon n="back" /></button><div style={{ flex: 1 }}><h1 style={{ fontSize: 24 }}>{e.name}</h1><div class="sub">{fmtDate(e.date)} · {when(e.date)}</div></div><button class="btn small ghost" onClick={() => setEdit(true)}>Edit</button></div>
      <div class="card">
        <div class="meta" style={{ marginTop: 0 }}>
          {e.start_time && <span><Icon n="clock" size={15} />{fmtTime(e.start_time)}{e.end_time && " – " + fmtTime(e.end_time)}</span>}
          {e.venue && <span><Icon n="pin" size={15} />{e.venue}</span>}
          <span><Icon n="people" size={15} />{heads(inv)} invited{e.expected ? ` · ${e.expected} expected` : ""} · {heads(coming)} confirmed</span>
        </div>
        {e.note && <p class="note" style={{ marginTop: 10 }}>{e.note}</p>}
      </div>

      <div class="sect"><h2>Who does what</h2><span class="muted small">{tasks.filter((t) => t.done).length}/{tasks.length} done</span></div>
      <div class="card" style={{ paddingTop: 4, paddingBottom: 8 }}>
        {tasks.map((t) => (
          <div class={"task" + (t.done ? " done" : "")} key={t.id}>
            <button class="box" aria-label={t.done ? "Mark not done" : "Mark done"} onClick={() => save("tasks", { ...t, done: !t.done })}>{t.done && <Icon n="check" size={16} />}</button>
            <div class="grow tx" style={{ flex: 1 }}>{t.text}{t.assignee && <span class="pill mute" style={{ marginLeft: 8 }}>{t.assignee}</span>}</div>
            <button class="icon-btn" aria-label="Delete task" onClick={() => remove("tasks", t.id)}><Icon n="trash" size={18} /></button>
          </div>))}
        <div class="two" style={{ gridTemplateColumns: "minmax(0,1fr) 84px auto", marginTop: 10, alignItems: "center" }}>
          <input class="search" style={{ margin: 0, padding: "0 12px" }} value={txt} onInput={(x) => setTxt(x.currentTarget.value)} onKeyDown={(x) => x.key === "Enter" && addTask()} placeholder="Task, e.g. Book pandit" />
          <input class="search" style={{ margin: 0, padding: "0 12px" }} value={who} onInput={(x) => setWho(x.currentTarget.value)} placeholder="Who?" />
          <button class="btn small" onClick={addTask}>Add</button>
        </div>
      </div>

      <div class="sect"><h2>Bookings</h2><button onClick={() => setBk(null)}>+ Add</button></div>
      {m.bs.length === 0 && <Empty title="No bookings" hint="Caterer, decorator, venue… link them here." />}
      {db.value.bookings.filter((b) => b.event_id === id).map((b) => <BookingRow b={b} onOpen={() => setBk(b)} />)}
      {m.total > 0 && <div class="card"><div style={{ display: "flex", justifyContent: "space-between" }}><b>Total {inr(m.total)}</b><span>{inr(m.paid)} paid</span></div><Progress value={m.paid} max={m.total} /><div style={{ marginTop: 6, color: "var(--warn)", fontWeight: 700 }}>{inr(m.pending)} pending</div></div>}

      <div class="sect"><h2>Guests invited</h2><button onClick={inviteAll}>Invite everyone</button></div>
      {inv.length === 0 && <Empty title="Nobody invited yet" hint="Tap Invite everyone, or pick events inside each guest." />}
      {inv.map((g) => <div class="row" key={g.id}><Avatar name={g.name} size={34} /><div class="grow"><div class="name ellipsis">{g.name}</div><div class="muted small">{g.count} {g.count === 1 ? "person" : "people"}</div></div><Pill tone={rsvpTone(g.rsvp)}>{g.rsvp === "yes" ? "Coming" : g.rsvp === "no" ? "No" : g.rsvp === "maybe" ? "Maybe" : "Waiting"}</Pill></div>)}

      {edit && <EventSheet event={e} onClose={() => setEdit(false)} />}
      {bk !== undefined && <BookingSheet booking={bk ?? undefined} eventId={id} onClose={() => setBk(undefined)} />}
    </div>
  );
}

export function BookingRow({ b, onOpen }: { b: Booking; onOpen: () => void }) {
  const paid = paidOf(b), pend = pendingOf(b), ev = db.value.events.find((x) => x.id === b.event_id);
  return (
    <div class="card tap" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(x) => x.key === "Enter" && onOpen()} style={b.status === "cancelled" ? { opacity: 0.55 } : undefined}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
        <div><h3>{b.vendor}</h3><div class="muted small">{KINDS.find(([v]) => v === b.kind)?.[1]}{ev ? ` · ${ev.name}` : ""}</div></div>
        <Pill tone={b.status === "done" ? "ok" : b.status === "cancelled" ? "bad" : b.status === "enquiry" ? "mute" : ""}>{b.status}</Pill>
      </div>
      {(b.contact || b.phone) && <div class="meta"><span>{b.contact}</span>{b.phone && <a href={"tel:" + b.phone} onClick={(x) => x.stopPropagation()} style={{ color: "var(--maroon)", fontWeight: 700 }}><Icon n="phone" size={14} /> {b.phone}</a>}</div>}
      {b.total > 0 && <div style={{ marginTop: 10 }}><Progress value={paid} max={b.total} />
        <div class="meta" style={{ justifyContent: "space-between", marginTop: 4 }}><span>{inr(paid)} paid of {inr(b.total)}</span><span style={{ color: pend ? "var(--warn)" : "var(--ok)", fontWeight: 700 }}>{pend ? `${inr(pend)} pending${b.due_date ? " by " + fmtDate(b.due_date) : ""}` : "Settled"}</span></div></div>}
    </div>
  );
}
