import { useState } from "preact/hooks";
import { db, events, heads, inviteText, invitedTo, paidOf, pendingOf, remove, save, uid, waUrl } from "../store";
import type { Booking, Event } from "../types";
import { BookingSheet, EventSheet, kindName, rsvpLabel, rsvpTone } from "../forms";
import { Avatar, Empty, Fab, Icon, Pill, Progress, Seg, back, daysTo, fmtDate, fmtTime, go, inr, when } from "../ui";
import { Todo, planView } from "./Todo";

export const evMoney = (id: string) => {
  const bs = db.value.bookings.filter((b) => b.event_id === id && b.status !== "cancelled");
  return { bs, total: bs.reduce((n, b) => n + b.total, 0), paid: bs.reduce((n, b) => n + paidOf(b), 0), pending: bs.reduce((n, b) => n + pendingOf(b), 0) };
};
const timeRange = (e: Event) => e.start_time && fmtTime(e.start_time) + (e.end_time ? " – " + fmtTime(e.end_time) : "");

export function EventCard({ e }: { e: Event }) {
  const inv = invitedTo(e.id), m = evMoney(e.id), tasks = db.value.tasks.filter((t) => t.event_id === e.id);
  return (
    <button class="card tap" onClick={() => go("/events/" + e.id)}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}><h3>{e.name}</h3><Pill tone={daysTo(e.date || "2999-01-01") < 0 ? "" : "accent"}>{e.date ? when(e.date) : "No date"}</Pill></div>
      <div class="meta"><span>{fmtDate(e.date)}{timeRange(e) && ` · ${timeRange(e)}`}</span>{e.venue && <span><Icon n="pin" size={14} />{e.venue}</span>}</div>
      <div class="meta">
        <span><Icon n="people" size={14} />{heads(inv)}{e.expected ? ` of ${e.expected}` : ""}</span>
        {m.bs.length > 0 && <span><Icon n="card" size={14} />{m.pending ? inr(m.pending) + " due" : "Paid"}</span>}
        {tasks.length > 0 && <span><Icon n="check" size={14} />{tasks.filter((t) => t.done).length}/{tasks.length}</span>}
      </div>
    </button>
  );
}

export function Events() {
  const [sheet, setSheet] = useState(false);
  const v = planView.value;
  return (
    <div class="page">
      <div class="top"><h1>{v === "todo" ? "To do" : "Events"}</h1></div>
      <div style={{ marginBottom: 14 }}><Seg value={v} options={[["events", "Events"], ["todo", "To do"]]} onChange={(x) => (planView.value = x)} /></div>
      {v === "todo" ? <Todo /> : <>
        {events.value.length === 0 ? <Empty title="No events yet" hint="Tap + to add Mehendi, Haldi, Sangeet, the wedding." /> : events.value.map((e) => <EventCard key={e.id} e={e} />)}
        <Fab label="Add event" onClick={() => setSheet(true)} />
      </>}
      {sheet && <EventSheet onClose={() => setSheet(false)} />}
    </div>
  );
}

export function EventDetail({ id }: { id: string }) {
  const e = db.value.events.find((x) => x.id === id);
  const [edit, setEdit] = useState(false); const [bk, setBk] = useState<Booking | null | undefined>(undefined);
  const [txt, setTxt] = useState(""); const [who, setWho] = useState("");
  if (!e) return <div class="page"><button class="icon-btn" aria-label="Back" onClick={back}><Icon n="back" /></button><Empty title="Event not found" /></div>;
  const inv = invitedTo(id), m = evMoney(id), tasks = db.value.tasks.filter((t) => t.event_id === id);
  const rowOf = (gid: string) => db.value.event_guests.find((x) => x.event_id === id && x.guest_id === gid);
  const sent = inv.filter((g) => rowOf(g.id)?.sent).length;
  const inviteAll = async () => { for (const g of db.value.guests) if (g.rsvp !== "no" && !rowOf(g.id)) await save("event_guests", { id: uid(), event_id: id, guest_id: g.id }); };
  const send = (g: (typeof inv)[number]) => { const r = rowOf(g.id)!; window.open(waUrl(g.phone, inviteText(g, e)), "_blank", "noopener"); save("event_guests", { ...r, sent: true }); };
  const addTask = async () => { if (!txt.trim()) return; await save("tasks", { id: uid(), event_id: id, text: txt.trim(), assignee: who.trim(), done: false }); setTxt(""); };
  return (
    <div class="page">
      <div class="top"><button class="icon-btn" aria-label="Back" onClick={back}><Icon n="back" /></button><div class="grow"><h1>{e.name}</h1><div class="sub">{fmtDate(e.date)}{timeRange(e) && ` · ${timeRange(e)}`}{e.date && ` · ${when(e.date)}`}</div></div><button class="link" onClick={() => setEdit(true)}>Edit</button></div>
      {(e.venue || e.note) && <div class="card">{e.venue && <div class="meta" style={{ margin: 0 }}><span><Icon n="pin" size={14} />{e.venue}</span></div>}{e.note && <p class="note" style={{ marginTop: e.venue ? 8 : 0 }}>{e.note}</p>}</div>}

      <div class="sect"><h2>To do</h2><span class="muted small">{tasks.filter((t) => t.done).length}/{tasks.length}</span></div>
      <div class="list">
        {tasks.map((t) => (
          <div class={"task" + (t.done ? " done" : "")} key={t.id}>
            <button class="box" aria-label={t.done ? "Mark not done" : "Mark done"} onClick={() => save("tasks", { ...t, done: !t.done })}><i>{t.done && <Icon n="check" size={16} />}</i></button>
            <div class="grow tx">{t.text}{t.assignee && <span class="pill" style={{ marginLeft: 8 }}>{t.assignee}</span>}</div>
            <button class="icon-btn" aria-label="Delete task" onClick={() => remove("tasks", t.id)}><Icon n="trash" size={18} /></button>
          </div>))}
        <div class="task" style={{ gap: 8, padding: "6px 10px" }}>
          <input class="search grow" style={{ margin: 0, minHeight: 40, padding: "0 10px" }} value={txt} onInput={(x) => setTxt(x.currentTarget.value)} onKeyDown={(x) => x.key === "Enter" && addTask()} placeholder="Add a task" aria-label="Task" />
          <input class="search" style={{ margin: 0, minHeight: 40, padding: "0 10px", width: 84 }} value={who} onInput={(x) => setWho(x.currentTarget.value)} placeholder="Who" aria-label="Who does it" />
          <button class="btn small" onClick={addTask} aria-label="Add task"><Icon n="add" size={20} /></button>
        </div>
      </div>

      <div class="sect"><h2>Bookings</h2><button class="link" onClick={() => setBk(null)}>Add</button></div>
      {db.value.bookings.filter((b) => b.event_id === id).length === 0 ? <Empty title="No bookings" /> : <div class="list">{db.value.bookings.filter((b) => b.event_id === id).map((b) => <button class="row" key={b.id} onClick={() => setBk(b)}><div class="grow"><div class="name">{b.vendor}</div><div class="muted small">{kindName(b.kind)}{b.phone && ` · ${b.phone}`}{(b.contacts?.length ?? 0) > 1 && ` +${b.contacts!.length - 1}`}</div></div>{b.total > 0 && <Pill tone={pendingOf(b) ? "warn" : "ok"}>{pendingOf(b) ? inr(pendingOf(b)) + " due" : "Paid"}</Pill>}</button>)}</div>}
      {m.total > 0 && <div class="muted small" style={{ margin: "-4px 2px 0" }}>{inr(m.paid)} paid of {inr(m.total)}<Progress value={m.paid} max={m.total} /></div>}

      <div class="sect"><h2>Invited {inv.length > 0 && `· ${sent}/${inv.length} sent`}</h2><button class="link" onClick={inviteAll}>Invite everyone</button></div>
      {inv.length === 0 ? <Empty title="Nobody invited yet" hint="Invite everyone, or pick events inside each guest." /> : <div class="list">{inv.map((g) => (
        <div class="row" key={g.id}><Avatar name={g.name} size={36} /><div class="grow"><div class="name ellipsis">{g.name}</div><div class="muted small">{g.count} {g.count === 1 ? "person" : "people"} · <span style={{ color: `var(--${rsvpTone(g.rsvp) || "muted"})` }}>{rsvpLabel(g.rsvp)}</span></div></div>
          {g.phone ? <button class={"btn small " + (rowOf(g.id)?.sent ? "ghost" : "")} onClick={() => send(g)} aria-label={`Send invite to ${g.name} on WhatsApp`}><Icon n="send" size={16} />{rowOf(g.id)?.sent ? "Resend" : "Invite"}</button> : <span class="muted small">No phone</span>}</div>))}</div>}

      {edit && <EventSheet event={e} onClose={() => setEdit(false)} />}
      {bk !== undefined && <BookingSheet booking={bk ?? undefined} eventId={id} onClose={() => setBk(undefined)} />}
    </div>
  );
}
