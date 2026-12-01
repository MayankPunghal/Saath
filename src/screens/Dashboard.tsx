import { useState } from "preact/hooks";
import { db, events, heads, pendingOf, ready, setting } from "../store";
import type { Event, Room } from "../types";
import { RoomSheet } from "../forms";
import { Icon, daysTo, fmtTime, go, today } from "../ui";
import { gf } from "./Guests";
import { RoomGrid } from "./Stay";
import { planView } from "./Todo";

type Todo = { n: number; text: string; tone: "bad" | "warn" | ""; to: () => void };

const rangeLabel = (a: string, b: string) => {
  const d = (s: string) => new Date(s + "T00:00:00");
  const m = (s: string) => d(s).toLocaleDateString("en-IN", { month: "short" });
  if (a === b) return d(a).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return m(a) === m(b) ? `${d(a).getDate()} – ${d(b).getDate()} ${m(b)} ${d(b).getFullYear()}` : `${d(a).getDate()} ${m(a)} – ${d(b).getDate()} ${m(b)} ${d(b).getFullYear()}`;
};

/** Segmented bar: each segment is a share of the whole; the counts beside it carry the meaning, not the colour. */
function Split({ parts }: { parts: [number, string][] }) {
  const total = parts.reduce((n, [v]) => n + v, 0);
  return <div class="split" aria-hidden="true">{total > 0 && parts.filter(([v]) => v > 0).map(([v, c]) => <i style={{ flex: v, background: c }} />)}</div>;
}

function Agenda({ list }: { list: Event[] }) {
  const days = [...new Set(list.map((e) => e.date))];
  return (
    <div class="list agenda">
      {days.map((day) => {
        const d = day ? new Date(day + "T00:00:00") : null, isToday = day === today();
        return (
          <div class="day" key={day || "none"}>
            <div class={"dnum" + (isToday ? " today" : "")}>{d ? <><span>{d.toLocaleDateString("en-IN", { weekday: "short" })}</span><b>{d.getDate()}</b><span>{d.toLocaleDateString("en-IN", { month: "short" })}</span></> : <span>No date</span>}</div>
            <div class="evs">
              {list.filter((e) => e.date === day).map((e) => {
                const going = db.value.event_guests.filter((x) => x.event_id === e.id).length;
                return (
                  <button class="ev" key={e.id} onClick={() => go("/events/" + e.id)}>
                    <div class="when">{e.start_time ? fmtTime(e.start_time) : "Time TBD"}</div>
                    <div class="grow"><div class="name ellipsis">{e.name}</div>{(e.venue || going > 0) && <div class="muted small ellipsis">{[e.venue, going > 0 && `${going} invited`].filter(Boolean).join(" · ")}</div>}</div>
                    <Icon n="chevron" size={20} />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Dashboard() {
  const [room, setRoom] = useState<Room | undefined>();
  const { guests: gs, rooms, bookings, tasks, event_guests } = db.value;
  const now = today();
  const upcoming = events.value.filter((e) => !e.date || e.date >= now);
  const dated = upcoming.filter((e) => e.date);
  const wedding = setting("date"), next = dated[0];
  const target = wedding && daysTo(wedding) >= 0 ? wedding : next?.date;
  const span = dated.length ? rangeLabel(dated[0].date, dated[dated.length - 1].date) : "";

  // Needs attention, most urgent first.
  const waiting = gs.filter((g) => g.rsvp === "pending");
  const noRoom = rooms.length ? gs.filter((g) => g.rsvp === "yes" && !g.room_id) : [];
  const weekOut = new Date(Date.now() + 7 * 864e5).toLocaleDateString("en-CA");
  const owing = bookings.filter((b) => pendingOf(b) > 0 && b.due_date);
  const late = owing.filter((b) => b.due_date < now), soon = owing.filter((b) => b.due_date >= now && b.due_date <= weekOut);
  const open = tasks.filter((t) => !t.done), lateTasks = open.filter((t) => t.due_date && t.due_date < now);
  const unsent = upcoming.map((e) => ({ e, n: event_guests.filter((x) => x.event_id === e.id && !x.sent && gs.find((g) => g.id === x.guest_id)?.phone).length })).filter((x) => x.n > 0);
  const toTasks = () => { planView.value = "todo"; go("/events"); };
  const todos: Todo[] = [
    late.length && { n: late.length, tone: "bad", text: late.length === 1 ? "payment overdue" : "payments overdue", to: () => go("/bookings") },
    lateTasks.length && { n: lateTasks.length, tone: "bad", text: lateTasks.length === 1 ? "task overdue" : "tasks overdue", to: toTasks },
    soon.length && { n: soon.length, tone: "warn", text: soon.length === 1 ? "payment due this week" : "payments due this week", to: () => go("/bookings") },
    ...unsent.slice(0, 2).map(({ e, n }) => ({ n, tone: "" as const, text: `invites to send for ${e.name}`, to: () => go("/events/" + e.id) })),
    waiting.length && { n: waiting.length, tone: "", text: waiting.length === 1 ? "guest hasn't replied" : "guests haven't replied", to: () => { gf.value = { rsvp: "pending", side: "all", noRoom: false }; go("/guests"); } },
    noRoom.length && { n: noRoom.length, tone: "", text: "confirmed, no room yet", to: () => { gf.value = { rsvp: "yes", side: "all", noRoom: true }; go("/guests"); } },
    open.length - lateTasks.length > 0 && { n: open.length - lateTasks.length, tone: "", text: "tasks to do", to: toTasks },
  ].filter(Boolean) as Todo[];

  const by = (r: string) => heads(gs.filter((g) => g.rsvp === r));
  const beds = rooms.reduce((n, r) => n + r.beds, 0), used = heads(gs.filter((g) => g.room_id));
  const fresh = ready.value && gs.length === 0 && events.value.length === 0;

  if (!ready.value) return <div class="page" aria-busy="true"><div class="skel" style={{ width: "60%", height: 30 }} /><div class="skel" style={{ width: "40%", height: 16, margin: "10px 0 28px" }} /><div class="skel" style={{ height: 150 }} /><div class="skel" style={{ height: 200, marginTop: 16 }} /></div>;
  return (
    <div class="page">
      <header class="hd">
        <h1>{setting("title") || "Saath"}</h1>
        {target && <p class="count"><b>{target === now ? "Today is the day" : daysTo(target) === 1 ? "Tomorrow" : `${daysTo(target)} days to go`}</b>{span && <span> · {span}</span>}</p>}
      </header>

      {fresh ? (
        <div class="list">
          {[["Add your guests", "/guests", "people"], ["Add the events", "/events", "event"], ["Add rooms for guests to stay", "/stay", "bed"]].map(([t, to, ic]) => <button class="row" onClick={() => go(to)}><Icon n={ic} /><span class="grow name">{t}</span><Icon n="chevron" size={20} /></button>)}
        </div>
      ) : <>
        <div class="sect"><h2>Needs attention</h2></div>
        {todos.length === 0 ? <div class="list"><div class="row muted"><Icon n="check" />All caught up</div></div> :
          <div class="list">{todos.slice(0, 6).map((t) => <button class="row todo" onClick={t.to}><span class={"n " + t.tone}>{t.n}</span><span class="grow">{t.text}</span><Icon n="chevron" size={20} /></button>)}</div>}

        {upcoming.length > 0 && <><div class="sect"><h2>Schedule</h2><button class="link" onClick={() => go("/events")}>All events</button></div><Agenda list={upcoming} /></>}

        <div class="sect"><h2>Progress</h2></div>
        <div class="list">
          <button class="row prog" onClick={() => go("/guests")}>
            <div class="grow">
              <div class="line"><span class="name">Guests</span><span class="muted small">{by("yes")} of {heads(gs.filter((g) => g.rsvp !== "no"))} coming</span></div>
              <Split parts={[[by("yes"), "var(--ok)"], [by("maybe"), "var(--gold)"], [by("pending"), "var(--line)"]]} />
              <div class="muted small">{by("yes")} coming · {by("maybe")} maybe · {by("pending")} waiting{by("no") > 0 && ` · ${by("no")} no`}</div>
            </div>
          </button>
          {rooms.length > 0 && <button class="row prog" onClick={() => go("/stay")}>
            <div class="grow">
              <div class="line"><span class="name">Rooms</span><span class="muted small">{used} of {beds} beds</span></div>
              <Split parts={[[used, "var(--accent)"], [Math.max(0, beds - used), "var(--line)"]]} />
              <div class="muted small">{rooms.filter((r) => !gs.some((g) => g.room_id === r.id)).length} of {rooms.length} rooms empty</div>
            </div>
          </button>}
        </div>

        {rooms.length > 0 && <><div class="sect"><h2>Stay</h2><button class="link" onClick={() => go("/stay")}>Manage</button></div><RoomGrid onPick={setRoom} /></>}
      </>}
      {room && <RoomSheet room={db.value.rooms.find((r) => r.id === room.id) ?? room} onClose={() => setRoom(undefined)} />}
    </div>
  );
}
