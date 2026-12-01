import { useState } from "preact/hooks";
import { db, pendingOf } from "../store";
import type { Booking } from "../types";
import { BookingSheet, kindName } from "../forms";
import { Empty, Fab, Icon, Pill, fmtDate, inr, when } from "../ui";

function BookingRow({ b, onOpen }: { b: Booking; onOpen: () => void }) {
  const pend = pendingOf(b), ev = db.value.events.find((x) => x.id === b.event_id);
  const late = pend > 0 && b.due_date && b.due_date < new Date().toLocaleDateString("en-CA");
  return (
    <div class="row" style={b.status === "cancelled" ? { opacity: 0.55 } : undefined}>
      <button class="row grow" style={{ padding: 0, minHeight: 0, background: "none" }} onClick={onOpen} aria-label={`Open ${b.vendor}`}>
        <div class="grow">
          <div class="name ellipsis">{b.vendor}</div>
          <div class="muted small ellipsis">{[kindName(b.kind), ev?.name, b.status !== "booked" && b.status].filter(Boolean).join(" · ")}</div>
          {b.due_date && pend > 0 && <div class="small" style={{ color: late ? "var(--bad)" : "var(--muted)", fontWeight: late ? 700 : undefined }}>Pay by {fmtDate(b.due_date)} · {when(b.due_date)}</div>}
        </div>
        {b.total > 0 && <Pill tone={pend ? (late ? "bad" : "warn") : "ok"}>{pend ? inr(pend) : "Paid"}</Pill>}
      </button>
      {b.phone && <a class="icon-btn call" href={"tel:" + b.phone} aria-label={`Call ${b.vendor}`}><Icon n="phone" size={20} /></a>}
    </div>
  );
}

export function Bookings() {
  const [f, setF] = useState("all");
  const [sheet, setSheet] = useState<Booking | null | undefined>(undefined);
  const list = [...db.value.bookings].filter((b) => f === "all" || (f === "due" ? pendingOf(b) > 0 : b.status === f))
    .sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9"));
  const due = db.value.bookings.reduce((n, b) => n + pendingOf(b), 0);
  return (
    <div class="page">
      <div class="top"><div class="grow"><h1>Bookings</h1>{due > 0 && <div class="sub">{inr(due)} still to pay</div>}</div></div>
      <div class="chips">{[["all", "All"], ["due", "Payment due"], ["enquiry", "Enquiry"], ["booked", "Booked"], ["done", "Done"]].map(([v, l]) => <button class={f === v ? "on" : ""} onClick={() => setF(v)}>{l}</button>)}</div>
      {list.length === 0 ? <Empty title="No bookings" hint="Tap + to add a venue, caterer, decorator…" /> : <div class="list">{list.map((b) => <BookingRow key={b.id} b={b} onOpen={() => setSheet(b)} />)}</div>}
      <Fab label="Add booking" onClick={() => setSheet(null)} />
      {sheet !== undefined && <BookingSheet booking={sheet ?? undefined} onClose={() => setSheet(undefined)} />}
    </div>
  );
}
