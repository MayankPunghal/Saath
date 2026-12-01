import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { db, guests, heads, save, say } from "../store";
import type { Guest } from "../types";
import { BulkGuests, GuestSheet, NEXT_RSVP, RSVP, rsvpLabel, rsvpTone, stayText } from "../forms";
import { Avatar, Empty, Fab, Icon } from "../ui";

/** Shared so Home can open Guests already filtered (e.g. "12 haven't replied"). */
export const gf = signal({ rsvp: "all", side: "all", noRoom: false });

export function Guests() {
  const [q, setQ] = useState("");
  const [sheet, setSheet] = useState<Guest | null | undefined>(undefined); const [bulk, setBulk] = useState(false);
  const all = guests.value, f = gf.value;
  const list = all.filter((g) => (f.rsvp === "all" || g.rsvp === f.rsvp) && (!f.noRoom || !g.room_id) && (g.name + g.grp + g.phone).toLowerCase().includes(q.toLowerCase()));
  const roomName = (id: string | null) => db.value.rooms.find((x) => x.id === id)?.name ?? "";
  const set = (p: Partial<typeof f>) => (gf.value = { ...f, ...p });
  const n = (r: string) => heads(all.filter((g) => g.rsvp === r));
  // Group by the guest's group (Family, Friends, Office…); biggest group first.
  const groups = new Map<string, Guest[]>();
  for (const g of list) groups.set(g.grp || "Others", [...(groups.get(g.grp || "Others") ?? []), g]);
  const sorted = [...groups].sort((a, b) => (a[0] === "Others" ? 1 : b[0] === "Others" ? -1 : heads(b[1]) - heads(a[1])));
  const cycle = (g: Guest) => {
    const next = NEXT_RSVP[g.rsvp];
    save("guests", { ...g, rsvp: next });
    say(`${g.name}: ${rsvpLabel(next)}`, () => save("guests", g));
  };
  return (
    <div class="page">
      <div class="top"><div class="grow"><h1>Guests</h1><div class="sub">{n("yes")} of {heads(all.filter((g) => g.rsvp !== "no"))} people coming</div></div><button class="link" onClick={() => setBulk(true)}>Add many</button></div>
      <div class="search"><Icon n="search" size={20} /><input type="search" value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Search name, group or phone" aria-label="Search guests" /></div>
      <div class="chips">
        {[["all", `All ${heads(all)}`], ...RSVP.map(([v, l]) => [v, `${l} ${n(v)}`])].map(([v, l]) => <button class={f.rsvp === v ? "on" : ""} onClick={() => set({ rsvp: v })}>{l}</button>)}
        <button class={f.noRoom ? "on" : ""} onClick={() => set({ noRoom: !f.noRoom })}>No room</button>
      </div>
      {all.length === 0 ? <Empty title="No guests yet" hint="Tap + to add one, or Add many to paste a list." />
        : list.length === 0 ? <Empty title="No one matches" hint={q ? `Nothing for "${q}".` : "Try another filter."} />
        : sorted.map(([grp, gs]) => (
          <section key={grp}>
            {sorted.length > 1 && <div class="grp"><span>{grp}</span><span>{heads(gs)} {heads(gs) === 1 ? "person" : "people"}</span></div>}
            <div class="list">{gs.map((g) => (
              <div class="row" key={g.id}>
                <button class="row grow" style={{ padding: 0, minHeight: 0, background: "none" }} onClick={() => setSheet(g)} aria-label={`Edit ${g.name}`}>
                  <Avatar name={g.name} />
                  <div class="grow"><div class="name ellipsis">{g.name}</div><div class="muted small">{[g.count > 1 ? `${g.count} people` : "1 person", g.room_id && `Room ${roomName(g.room_id)}`, stayText(g), !g.phone && "no phone"].filter(Boolean).join(" · ")}</div></div>
                </button>
                <button class={"pill " + rsvpTone(g.rsvp)} onClick={() => cycle(g)} aria-label={`${g.name} is ${rsvpLabel(g.rsvp)}. Tap to change`}>{rsvpLabel(g.rsvp)}</button>
              </div>))}</div>
          </section>))}
      <Fab label="Add guest" onClick={() => setSheet(null)} />
      {sheet !== undefined && <GuestSheet guest={sheet ?? undefined} onClose={() => setSheet(undefined)} />}
      {bulk && <BulkGuests onClose={() => setBulk(false)} />}
    </div>
  );
}
