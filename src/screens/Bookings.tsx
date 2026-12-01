import { useState } from "preact/hooks";
import { db, paidOf, pendingOf } from "../store";
import type { Booking } from "../types";
import { BookingSheet } from "../forms";
import { Empty, Fab, inr } from "../ui";
import { BookingRow } from "./Events";

export function Bookings() {
  const [f, setF] = useState("all"); const [sheet, setSheet] = useState<Booking | null | undefined>(undefined);
  const all = db.value.bookings.filter((b) => b.status !== "cancelled");
  const total = all.reduce((n, b) => n + b.total, 0), paid = all.reduce((n, b) => n + paidOf(b), 0);
  const list = [...db.value.bookings].filter((b) => f === "all" || (f === "due" ? pendingOf(b) > 0 : b.status === f))
    .sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9"));
  return (
    <div class="page">
      <div class="top"><div style={{ flex: 1 }}><h1>Bookings</h1><div class="sub">{db.value.bookings.length} vendors &amp; places</div></div></div>
      <div class="stats" style={{ marginBottom: 12 }}>
        <div class="stat"><b>{inr(paid)}</b><span>paid so far of {inr(total)}</span></div>
        <div class="stat"><b style={{ color: total - paid ? "var(--warn)" : "var(--ok)" }}>{inr(total - paid)}</b><span>still to pay</span></div>
      </div>
      <div class="chips">{[["all", "All"], ["due", "Payment due"], ["enquiry", "Enquiry"], ["booked", "Booked"], ["done", "Done"]].map(([v, l]) => <button class={f === v ? "on" : ""} onClick={() => setF(v)}>{l}</button>)}</div>
      {list.length === 0 ? <Empty title="No bookings" hint="Add venue, caterer, decorator, photographer… with phone numbers and advance paid." /> : list.map((b) => <BookingRow key={b.id} b={b} onOpen={() => setSheet(b)} />)}
      <Fab label="Booking" onClick={() => setSheet(null)} />
      {sheet !== undefined && <BookingSheet booking={sheet ?? undefined} onClose={() => setSheet(undefined)} />}
    </div>
  );
}
