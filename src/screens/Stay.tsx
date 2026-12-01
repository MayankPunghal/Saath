import { useState } from "preact/hooks";
import { db, heads, occupants } from "../store";
import type { Room } from "../types";
import { RoomSheet } from "../forms";
import { Empty, Fab, Progress } from "../ui";

/** Rooms grouped by building; each tile is coloured by how full it is. Tap to assign guests. */
export function RoomGrid({ onPick }: { onPick: (r: Room) => void }) {
  const byB = new Map<string, Room[]>();
  for (const r of db.value.rooms) byB.set(r.building || "Rooms", [...(byB.get(r.building || "Rooms") ?? []), r]);
  return (
    <>
      {[...byB].map(([b, rooms]) => {
        const rs = [...rooms].sort((x, y) => x.name.localeCompare(y.name, undefined, { numeric: true }));
        const beds = rs.reduce((n, r) => n + r.beds, 0), used = rs.reduce((n, r) => n + heads(occupants(r.id)), 0);
        return (
          <div class="bld card" key={b}>
            <div class="bld-head"><b>{b}</b><span class="muted small">{used}/{beds} beds · {rs.filter((r) => !occupants(r.id).length).length} empty rooms</span></div>
            <Progress value={used} max={beds} />
            <div class="tiles">{rs.map((r) => {
              const u = heads(occupants(r.id)); const cls = u === 0 ? "" : u > r.beds ? "over" : u === r.beds ? "full" : "part";
              return <button class={"tile " + cls} key={r.id} onClick={() => onPick(r)} aria-label={`Room ${r.name}, ${u} of ${r.beds}`}><b>{r.name}</b><span>{u}/{r.beds}</span></button>;
            })}</div>
          </div>
        );
      })}
      {byB.size > 0 && <div class="legend"><span><i style={{ border: "1.5px dashed var(--muted)" }} />Empty</span><span><i style={{ background: "var(--gold)" }} />Partly filled</span><span><i style={{ background: "var(--maroon)" }} />Full</span><span><i style={{ background: "var(--bad)" }} />Over capacity</span></div>}
    </>
  );
}

export function Stay() {
  const [room, setRoom] = useState<Room | null | undefined>(undefined); // undefined = closed, null = new
  const total = db.value.rooms.reduce((n, r) => n + r.beds, 0), used = heads(db.value.guests.filter((g) => g.room_id));
  const unassigned = db.value.guests.filter((g) => !g.room_id && g.rsvp === "yes");
  return (
    <div class="page">
      <div class="top"><div style={{ flex: 1 }}><h1>Stay</h1><div class="sub">{db.value.rooms.length} rooms · {used}/{total} beds filled</div></div></div>
      {unassigned.length > 0 && <div class="card"><b>{heads(unassigned)} confirmed people</b> <span class="muted">({unassigned.length} guests) still have no room.</span></div>}
      {db.value.rooms.length === 0 ? <Empty title="No rooms yet" hint="Add a building and its rooms, then give each guest a room." /> : <RoomGrid onPick={setRoom} />}
      <Fab label="Room" onClick={() => setRoom(null)} />
      {room !== undefined && <RoomSheet room={room ?? undefined} onClose={() => setRoom(undefined)} />}
    </div>
  );
}
