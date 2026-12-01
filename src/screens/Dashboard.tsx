import { useState } from "preact/hooks";
import { db, events, heads, paidOf, pendingOf, setting } from "../store";
import type { Room } from "../types";
import { RoomSheet } from "../forms";
import { Icon, daysTo, fmtDate, go, inr, inrShort, today, when } from "../ui";
import { EventCard } from "./Events";
import { gf } from "./Guests";
import { planView } from "./Todo";
import { RoomGrid } from "./Stay";

type Todo = { n: number | string; text: string; to: () => void };

export function Dashboard() {
  const [room, setRoom] = useState<Room | undefined>();
  const { guests: gs, rooms, bookings, tasks, event_guests } = db.value;
  const upcoming = events.value.filter((e) => !e.date || e.date >= today());
  const wedding = setting("date"), next = upcoming.find((e) => e.date);
  const target = wedding && daysTo(wedding) >= 0 ? { date: wedding, name: "the wedding" } : next ? { date: next.date, name: next.name } : null;

  const waiting = gs.filter((g) => g.rsvp === "pending");
  const noRoom = rooms.length ? gs.filter((g) => g.rsvp === "yes" && !g.room_id) : [];
  const weekOut = new Date(Date.now() + 7 * 864e5).toLocaleDateString("en-CA");
  const dueSoon = bookings.filter((b) => pendingOf(b) > 0 && b.due_date && b.due_date <= weekOut);
  const unsent = upcoming.map((e) => ({ e, n: event_guests.filter((x) => x.event_id === e.id && !x.sent && db.value.guests.find((g) => g.id === x.guest_id)?.phone).length })).filter((x) => x.n > 0);
  const openTasks = tasks.filter((t) => !t.done);
  const lateTasks = openTasks.filter((t) => t.due_date && t.due_date < today());
  const todos: Todo[] = [
    waiting.length && { n: waiting.length, text: "haven't replied", to: () => { gf.value = { rsvp: "pending", side: "all", noRoom: false }; go("/guests"); } },
    noRoom.length && { n: noRoom.length, text: "confirmed, no room yet", to: () => { gf.value = { rsvp: "yes", side: "all", noRoom: true }; go("/guests"); } },
    dueSoon.length && { n: dueSoon.length, text: `payments due by ${fmtDate(weekOut)} · ${inr(dueSoon.reduce((n, b) => n + pendingOf(b), 0))}`, to: () => go("/bookings") },
    ...unsent.slice(0, 2).map(({ e, n }) => ({ n, text: `invites to send for ${e.name}`, to: () => go("/events/" + e.id) })),
    openTasks.length && { n: openTasks.length, text: lateTasks.length ? `tasks open, ${lateTasks.length} overdue` : "tasks open", to: () => { planView.value = "todo"; go("/events"); } },
  ].filter(Boolean) as Todo[];

  const live = bookings.filter((b) => b.status !== "cancelled");
  const beds = rooms.reduce((n, r) => n + r.beds, 0), used = heads(gs.filter((g) => g.room_id));
  return (
    <div class="page">
      <div class="top"><div class="grow"><h1>{setting("title") || "Saath"}</h1>{target && <div class="sub">{target.date === today() ? "Today is " : `${daysTo(target.date)} days to `}{target.name} · {fmtDate(target.date)}</div>}</div></div>

      <div class="figs" style={{ marginBottom: 8 }}>
        <button onClick={() => go("/guests")}><b>{heads(gs.filter((g) => g.rsvp === "yes"))}<span style={{ fontWeight: 600 }}>/{heads(gs.filter((g) => g.rsvp !== "no"))}</span></b><span>Coming</span></button>
        <button onClick={() => go("/stay")}><b>{used}<span style={{ fontWeight: 600 }}>/{beds}</span></b><span>Beds</span></button>
        <button onClick={() => go("/bookings")}><b>{inrShort(live.reduce((n, b) => n + paidOf(b), 0))}<span style={{ fontWeight: 600 }}>/{inrShort(live.reduce((n, b) => n + b.total, 0))}</span></b><span>Paid</span></button>
      </div>

      <div class="sect"><h2>To do</h2></div>
      {todos.length === 0 ? <div class="list"><div class="row muted">All caught up.</div></div> :
        <div class="list">{todos.map((t) => <button class="row todo" onClick={t.to}><span class="n">{t.n}</span><span class="grow">{t.text}</span><Icon n="chevron" size={20} /></button>)}</div>}

      {rooms.length > 0 && <><div class="sect"><h2>Rooms</h2><button class="link" onClick={() => go("/stay")}>Manage</button></div><RoomGrid onPick={setRoom} /></>}

      {upcoming.length > 0 && <><div class="sect"><h2>Next up</h2><button class="link" onClick={() => go("/events")}>All</button></div>{upcoming.slice(0, 2).map((e) => <EventCard key={e.id} e={e} />)}</>}
      {gs.length === 0 && events.value.length === 0 && <div class="empty"><b>Start with your guests</b>Add guests, events and rooms from the tabs below.</div>}
      {room && <RoomSheet room={db.value.rooms.find((r) => r.id === room.id) ?? room} onClose={() => setRoom(undefined)} />}
    </div>
  );
}
