import { useState } from "preact/hooks";
import { db, guests, heads } from "../store";
import type { Guest } from "../types";
import { BulkGuests, GuestSheet, RSVP, rsvpTone } from "../forms";
import { Avatar, Empty, Fab, Icon, Pill } from "../ui";

export function Guests() {
  const [q, setQ] = useState(""); const [rsvp, setRsvp] = useState<string>("all"); const [side, setSide] = useState<string>("all");
  const [sheet, setSheet] = useState<Guest | null | undefined>(undefined); const [bulk, setBulk] = useState(false);
  const all = guests.value;
  const list = all.filter((g) => (rsvp === "all" || g.rsvp === rsvp) && (side === "all" || g.side === side || g.side === "both") && (g.name + g.grp + g.phone).toLowerCase().includes(q.toLowerCase()));
  const yes = all.filter((g) => g.rsvp === "yes");
  const roomName = (id: string | null) => { const r = db.value.rooms.find((x) => x.id === id); return r ? r.name : ""; };
  return (
    <div class="page">
      <div class="top"><div style={{ flex: 1 }}><h1>Guests</h1><div class="sub">{all.length} invites · {heads(all)} people · {heads(yes)} confirmed</div></div><button class="btn small ghost" onClick={() => setBulk(true)}>Add many</button></div>
      <div class="search"><Icon n="search" size={20} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Search name, group, phone" aria-label="Search guests" /></div>
      <div class="chips">
        {[["all", "All"], ...RSVP].map(([v, l]) => <button class={rsvp === v ? "on" : ""} onClick={() => setRsvp(v)}>{l}{v !== "all" && ` ${all.filter((g) => g.rsvp === v).length}`}</button>)}
        <span style={{ width: 1, background: "var(--line)" }} />
        {[["all", "Both sides"], ["bride", "Bride"], ["groom", "Groom"]].map(([v, l]) => <button class={side === v ? "on" : ""} onClick={() => setSide(v)}>{l}</button>)}
      </div>
      {all.length === 0 ? <Empty title="No guests yet" hint="Tap Guest to add one, or Add many to paste a whole list." />
        : list.length === 0 ? <Empty title="No match" hint="Try a different filter." />
        : list.map((g) => (
          <button class="row" key={g.id} onClick={() => setSheet(g)}>
            <Avatar name={g.name} />
            <div class="grow">
              <div class="name ellipsis">{g.name}</div>
              <div class="muted small ellipsis">{[g.grp, g.side === "both" ? "" : g.side === "bride" ? "Bride side" : "Groom side", `${g.count} ${g.count === 1 ? "person" : "people"}`].filter(Boolean).join(" · ")}</div>
            </div>
            {g.room_id && <Pill tone="mute"><Icon n="bed" size={13} />{roomName(g.room_id)}</Pill>}
            <Pill tone={rsvpTone(g.rsvp)}>{RSVP.find(([v]) => v === g.rsvp)![1]}</Pill>
          </button>))}
      <Fab label="Guest" onClick={() => setSheet(null)} />
      {sheet !== undefined && <GuestSheet guest={sheet ?? undefined} onClose={() => setSheet(undefined)} />}
      {bulk && <BulkGuests onClose={() => setBulk(false)} />}
    </div>
  );
}
