import { useState } from "preact/hooks";
import { db, events, heads, pendingOf } from "../store";
import type { Room } from "../types";
import { RoomSheet } from "../forms";
import { Logo, daysTo, fmtDate, go, inr, today } from "../ui";
import { EventCard, when } from "./Events";
import { RoomGrid } from "./Stay";

export function Dashboard() {
  const [room, setRoom] = useState<Room | undefined>();
  const gs = db.value.guests, rooms = db.value.rooms;
  const next = events.value.find((e) => e.date && e.date >= today());
  const upcoming = events.value.filter((e) => !e.date || e.date >= today()).slice(0, 3);
  const yes = heads(gs.filter((g) => g.rsvp === "yes")), waiting = gs.filter((g) => g.rsvp === "pending").length;
  const beds = rooms.reduce((n, r) => n + r.beds, 0), used = heads(gs.filter((g) => g.room_id));
  const dues = db.value.bookings.filter((b) => pendingOf(b) > 0).sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9"));
  const pending = dues.reduce((n, b) => n + pendingOf(b), 0);
  return (
    <div class="page">
      <div class="top"><Logo size={40} /><div style={{ flex: 1 }}><h1>Saath</h1><div class="sub">Planning the big day, together</div></div></div>

      <div class="hero">
        {next ? <><div class="big">{daysTo(next.date) === 0 ? "Today" : daysTo(next.date)}</div><div class="lbl">{daysTo(next.date) === 0 ? "" : "days to "}<b>{next.name}</b> · {fmtDate(next.date)}</div></>
          : <><div class="t-title" style={{ fontSize: 22, fontWeight: 800 }}>Welcome 🙏</div><div class="lbl">Add your first event to start the countdown.</div><button class="btn" style={{ marginTop: 12, background: "var(--on-maroon)", color: "var(--maroon)" }} onClick={() => go("/events")}>Add event</button></>}
      </div>

      <div class="stats">
        <button class="stat" onClick={() => go("/guests")}><b>{yes}</b><span>people confirmed · {waiting} invites waiting</span></button>
        <button class="stat" onClick={() => go("/stay")}><b>{used}/{beds}</b><span>beds filled · {rooms.filter((r) => !db.value.guests.some((g) => g.room_id === r.id)).length} rooms empty</span></button>
        <button class="stat" onClick={() => go("/bookings")}><b style={{ color: pending ? "var(--warn)" : "var(--ok)" }}>{inr(pending)}</b><span>payments pending</span></button>
        <button class="stat" onClick={() => go("/guests")}><b>{heads(gs)}</b><span>people invited · {gs.length} invites</span></button>
      </div>

      <div class="sect"><h2>Rooms</h2><button onClick={() => go("/stay")}>Manage</button></div>
      {rooms.length === 0 ? <div class="card muted">No rooms yet. Add buildings and rooms in <a href="#/stay" style={{ color: "var(--maroon)", fontWeight: 700 }}>Stay</a> to see who sleeps where.</div> : <RoomGrid onPick={setRoom} />}

      <div class="sect"><h2>Coming up</h2><button onClick={() => go("/events")}>All events</button></div>
      {upcoming.length === 0 ? <div class="card muted">No upcoming events.</div> : upcoming.map((e) => <EventCard key={e.id} e={e} />)}

      {dues.length > 0 && <>
        <div class="sect"><h2>Payments to make</h2><button onClick={() => go("/bookings")}>See all</button></div>
        {dues.slice(0, 4).map((b) => (
          <button class="row" key={b.id} onClick={() => go("/bookings")}>
            <div class="grow"><div class="name">{b.vendor}</div><div class="muted small">{b.due_date ? `Due ${fmtDate(b.due_date)} · ${when(b.due_date)}` : "No due date"}</div></div>
            <b style={{ color: "var(--warn)" }}>{inr(pendingOf(b))}</b>
          </button>))}
      </>}
      {room && <RoomSheet room={db.value.rooms.find((r) => r.id === room.id) ?? room} onClose={() => setRoom(undefined)} />}
    </div>
  );
}
