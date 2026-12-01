import { useState } from "preact/hooks";
import { db, heads, occupants, planRooms, save } from "../store";
import type { Room } from "../types";
import { RoomSheet } from "../forms";
import { Avatar, Empty, Fab, Icon, Sheet } from "../ui";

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
          <section class="bld" key={b}>
            <div class="bld-head"><b>{b}</b><span class="muted small">{used}/{beds} beds</span></div>
            <div class="tiles">{rs.map((r) => {
              const u = heads(occupants(r.id)); const cls = u === 0 ? "" : u > r.beds ? "over" : u === r.beds ? "full" : "part";
              return <button class={"tile " + cls} key={r.id} onClick={() => onPick(r)} aria-label={`Room ${r.name}, ${u} of ${r.beds} beds`}><b>{r.name}</b><span>{u}/{r.beds}</span></button>;
            })}</div>
          </section>
        );
      })}
    </>
  );
}

function AutoFill({ onClose }: { onClose: () => void }) {
  const { plan, left } = planRooms();
  const apply = async () => { for (const { guest, room } of plan) await save("guests", { ...guest, room_id: room.id }); onClose(); };
  return (
    <Sheet title="Auto-fill rooms" onClose={onClose} footer={<button class="btn wide" onClick={apply} disabled={!plan.length}>Assign {plan.length || ""}</button>}>
      <p class="muted" style={{ marginBottom: 12 }}>Confirmed guests without a room, biggest families first, tightest fit, bride and groom side kept apart.</p>
      {plan.length === 0 ? <Empty title="Nothing to assign" hint="No confirmed guests need a room, or no space is free." /> :
        <div class="list">{plan.map(({ guest, room }) => <div class="row" key={guest.id}><Avatar name={guest.name} size={36} /><div class="grow"><div class="name ellipsis">{guest.name}</div><div class="muted small">{guest.count} {guest.count === 1 ? "person" : "people"}</div></div><span class="pill">{room.building ? room.building + " " : ""}{room.name}</span></div>)}</div>}
      {left.length > 0 && <p class="err">{left.length} won't fit: {left.map((g) => g.name).join(", ")}</p>}
    </Sheet>
  );
}

export function Stay() {
  const [room, setRoom] = useState<Room | null | undefined>(undefined); // undefined = closed, null = new
  const [auto, setAuto] = useState(false);
  const total = db.value.rooms.reduce((n, r) => n + r.beds, 0), used = heads(db.value.guests.filter((g) => g.room_id));
  const need = db.value.guests.filter((g) => g.rsvp === "yes" && !g.room_id);
  return (
    <div class="page">
      <div class="top"><div class="grow"><h1>Stay</h1><div class="sub">{used} of {total} beds filled</div></div></div>
      {db.value.rooms.length === 0 ? <Empty title="No rooms yet" hint="Tap + to add rooms by building, then give each guest a room." /> : <>
        {need.length > 0 && <div class="banner"><span>{heads(need)} {heads(need) === 1 ? "person needs" : "people need"} a room</span><button class="btn small" onClick={() => setAuto(true)}><Icon n="wand" size={18} />Auto-fill</button></div>}
        <div class="legend" aria-hidden="true"><span><i />Empty</span><span><i class="part" />Space left</span><span><i class="full" />Full</span><span><i class="over" />Too many</span></div>
        <RoomGrid onPick={setRoom} />
      </>}
      <Fab label="Add room" onClick={() => setRoom(null)} />
      {room !== undefined && <RoomSheet room={room ? db.value.rooms.find((r) => r.id === room.id) ?? room : undefined} onClose={() => setRoom(undefined)} />}
      {auto && <AutoFill onClose={() => setAuto(false)} />}
    </div>
  );
}
