import { db, events, heads, pendingOf, ready, setting, staysOn } from "../store";
import { stayText } from "../forms";
import { Avatar, Icon, daysTo, fmtTime, go, today } from "../ui";
import { gf } from "./Guests";
import { shownDay } from "./Stay";
import { Agenda } from "./Events";
import { planView } from "./Todo";

type Todo = { n: number; text: string; tone: "bad" | "warn" | ""; to: () => void };

const rangeLabel = (a: string, b: string) => {
  const d = (s: string) => new Date(s + "T00:00:00");
  const m = (s: string) => d(s).toLocaleDateString("en-IN", { month: "short" });
  if (a === b) return d(a).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return m(a) === m(b) ? `${d(a).getDate()} – ${d(b).getDate()} ${m(b)} ${d(b).getFullYear()}` : `${d(a).getDate()} ${m(a)} – ${d(b).getDate()} ${m(b)} ${d(b).getFullYear()}`;
};
const dayShort = (s: string) => new Date(s + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);

/** Who has a bed: everyone expected (not a "No") counts, so it works before RSVPs come in. */
function Rooms() {
  const { guests: gs, rooms } = db.value;
  const expected = gs.filter((g) => g.rsvp !== "no");
  const roomed = expected.filter((g) => g.room_id), waiting = expected.filter((g) => !g.room_id).sort((a, b) => b.count - a.count);
  const have = heads(roomed), need = heads(waiting), total = have + need;
  const night = shownDay(), beds = rooms.reduce((n, r) => n + r.beds, 0);
  const free = beds - heads(gs.filter((g) => g.room_id && staysOn(g, night)));
  const showNeed = () => { gf.value = { rsvp: "all", side: "all", noRoom: true }; go("/guests"); };

  if (!rooms.length) return (
    <div class="card acc">
      <p class="muted">No rooms yet. Add them to see who has a place to stay.</p>
      <button class="btn small" onClick={() => go("/stay")}><Icon n="bed" size={18} />Add rooms</button>
    </div>
  );
  return (
    <div class="card acc">
      <div class="stats">
        <div><b>{have}</b><span>have a room</span></div>
        <div class={need ? "need" : ""}><b>{need}</b><span>{need ? "still need one" : "all placed"}</span></div>
      </div>
      <div class="split" aria-hidden="true">{total > 0 && <><i style={{ flex: have, background: "var(--ok)" }} /><i style={{ flex: need, background: "var(--warn)" }} /></>}</div>
      <p class="muted small">{people(total)} expected · {Math.max(0, free)} of {beds} beds free{night && ` ${night === today() ? "tonight" : "on " + dayShort(night)}`}{free < 0 && ` · ${-free} too many`}</p>
      {waiting.length > 0 && <div class="acc-list">
        {waiting.slice(0, 4).map((g) => <button class="row" key={g.id} onClick={showNeed}><Avatar name={g.name} size={32} /><span class="grow ellipsis">{g.name}</span><span class="muted small">{[people(g.count), stayText(g)].filter(Boolean).join(" · ")}</span></button>)}
      </div>}
      <div class="acc-foot">
        {waiting.length > 4 && <button class="link" onClick={showNeed}>All {waiting.length} without a room</button>}
        <button class="btn small soft" onClick={() => go("/stay")}>{need ? "Give rooms" : "Open rooms"}</button>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { guests: gs, bookings, tasks, event_guests } = db.value;
  const now = today();
  const upcoming = events.value.filter((e) => !e.date || e.date >= now);
  const dated = upcoming.filter((e) => e.date);
  const wedding = setting("date"), next = dated[0];
  const target = wedding && daysTo(wedding) >= 0 ? wedding : next?.date;
  const span = dated.length ? rangeLabel(dated[0].date, dated[dated.length - 1].date) : "";

  // Needs attention, most urgent first.
  const waiting = gs.filter((g) => g.rsvp === "pending");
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
    open.length - lateTasks.length > 0 && { n: open.length - lateTasks.length, tone: "", text: "tasks to do", to: toTasks },
  ].filter(Boolean) as Todo[];

  const inv = next ? event_guests.filter((x) => x.event_id === next.id) : [];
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
        {next && <button class="card next" onClick={() => go("/events/" + next.id)}>
          <span class="eyebrow">{next.date === now ? "Today" : "Next up"}</span>
          <h3>{next.name}</h3>
          <p class="muted">{[dayShort(next.date), next.start_time && fmtTime(next.start_time), next.venue].filter(Boolean).join(" · ")}</p>
          {inv.length > 0 && <p class="small">{inv.filter((x) => x.sent).length} of {inv.length} invites sent</p>}
        </button>}

        <div class="sect"><h2>Rooms</h2></div>
        <Rooms />

        <div class="sect"><h2>Needs attention</h2></div>
        {todos.length === 0 ? <div class="list"><div class="row muted"><Icon n="check" />All caught up</div></div> :
          <div class="list">{todos.slice(0, 6).map((t) => <button class="row todo" onClick={t.to}><span class={"n " + t.tone}>{t.n}</span><span class="grow">{t.text}</span><Icon n="chevron" size={20} /></button>)}</div>}

        {upcoming.length > (next ? 1 : 0) && <><div class="sect"><h2>After that</h2><button class="link" onClick={() => go("/events")}>All events</button></div><Agenda list={upcoming.filter((e) => e !== next)} /></>}
      </>}
    </div>
  );
}
