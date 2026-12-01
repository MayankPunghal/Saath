import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { db, guests, heads, save } from "../store";
import type { Guest } from "../types";
import { BulkGuests, GuestSheet, NEXT_RSVP, RSVP, rsvpLabel, rsvpTone } from "../forms";
import { Avatar, Empty, Fab, Icon, Pill } from "../ui";

/** Shared so Home can open Guests already filtered (e.g. "12 haven't replied"). */
export const gf = signal({ rsvp: "all", side: "all", noRoom: false });

export function Guests() {
  const [q, setQ] = useState("");
  const [sheet, setSheet] = useState<Guest | null | undefined>(undefined); const [bulk, setBulk] = useState(false);
  const all = guests.value, f = gf.value;
  const list = all.filter((g) => (f.rsvp === "all" || g.rsvp === f.rsvp) && (f.side === "all" || g.side === f.side || g.side === "both") && (!f.noRoom || !g.room_id) && (g.name + g.grp + g.phone).toLowerCase().includes(q.toLowerCase()));
  const roomName = (id: string | null) => db.value.rooms.find((x) => x.id === id)?.name ?? "";
  const set = (p: Partial<typeof f>) => (gf.value = { ...f, ...p });
  const n = (r: string) => all.filter((g) => g.rsvp === r).length;
  return (
    <div class="page">
      <div class="top"><div class="grow"><h1>Guests</h1><div class="sub">{heads(all.filter((g) => g.rsvp === "yes"))} coming of {heads(all)}</div></div><button class="link" onClick={() => setBulk(true)}>Add many</button></div>
      <div class="search"><Icon n="search" size={20} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Search" aria-label="Search guests" /></div>
      <div class="chips">
        {[["all", "All"], ...RSVP.map(([v, l]) => [v, `${l} ${n(v)}`])].map(([v, l]) => <button class={f.rsvp === v ? "on" : ""} onClick={() => set({ rsvp: v })}>{l}</button>)}
        <button class={f.noRoom ? "on" : ""} onClick={() => set({ noRoom: !f.noRoom })}>No room</button>
        {[["bride", "Bride"], ["groom", "Groom"]].map(([v, l]) => <button class={f.side === v ? "on" : ""} onClick={() => set({ side: f.side === v ? "all" : v })}>{l}</button>)}
      </div>
      {all.length === 0 ? <Empty title="No guests yet" hint="Tap + to add one, or Add many to paste a list." />
        : list.length === 0 ? <Empty title="No match" />
        : <div class="list">{list.map((g) => (
          <div class="row" key={g.id}>
            <button class="row grow" style={{ padding: 0, minHeight: 0, background: "none" }} onClick={() => setSheet(g)} aria-label={`Edit ${g.name}`}>
              <Avatar name={g.name} />
              <div class="grow"><div class="name ellipsis">{g.name}</div><div class="muted small ellipsis">{[g.grp, g.side !== "both" && (g.side === "bride" ? "Bride" : "Groom"), g.count > 1 && `${g.count} people`, g.room_id && `Room ${roomName(g.room_id)}`].filter(Boolean).join(" · ")}</div></div>
            </button>
            <button class={"pill " + rsvpTone(g.rsvp)} onClick={() => save("guests", { ...g, rsvp: NEXT_RSVP[g.rsvp] })} aria-label={`${rsvpLabel(g.rsvp)}. Tap to change`}>{rsvpLabel(g.rsvp)}</button>
          </div>))}</div>}
      <Fab label="Add guest" onClick={() => setSheet(null)} />
      {sheet !== undefined && <GuestSheet guest={sheet ?? undefined} onClose={() => setSheet(undefined)} />}
      {bulk && <BulkGuests onClose={() => setBulk(false)} />}
    </div>
  );
}
