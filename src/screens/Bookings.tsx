import { useState } from "preact/hooks";
import { db, paidOf, pendingOf, setSetting, setting } from "../store";
import type { Booking } from "../types";
import { BookingSheet, KINDS, kindName } from "../forms";
import { Empty, Fab, Icon, Pill, Progress, Seg, fmtDate, inr, when } from "../ui";

function BookingRow({ b, onOpen }: { b: Booking; onOpen: () => void }) {
  const pend = pendingOf(b), ev = db.value.events.find((x) => x.id === b.event_id);
  const late = pend > 0 && b.due_date && b.due_date < new Date().toLocaleDateString("en-CA");
  return (
    <button class="row" onClick={onOpen} style={b.status === "cancelled" ? { opacity: 0.55 } : undefined}>
      <div class="grow">
        <div class="name ellipsis">{b.vendor}</div>
        <div class="muted small ellipsis">{[kindName(b.kind), ev?.name, b.status !== "booked" && b.status].filter(Boolean).join(" · ")}</div>
        {b.due_date && pend > 0 && <div class="small" style={{ color: late ? "var(--bad)" : "var(--muted)" }}>Pay by {fmtDate(b.due_date)} · {when(b.due_date)}</div>}
      </div>
      {b.total > 0 && <Pill tone={pend ? (late ? "bad" : "warn") : "ok"}>{pend ? inr(pend) : "Paid"}</Pill>}
    </button>
  );
}

function Budget() {
  const live = db.value.bookings.filter((b) => b.status !== "cancelled");
  const [total, setTotal] = useState(setting("budget"));
  const budget = parseInt(total, 10) || 0, committed = live.reduce((n, b) => n + b.total, 0), paid = live.reduce((n, b) => n + paidOf(b), 0);
  const kinds = KINDS.filter(([k]) => live.some((b) => b.kind === k) || setting("plan_" + k));
  return (
    <>
      <label class="field"><span>Total budget ₹</span><input inputMode="numeric" value={total} onInput={(e) => setTotal(e.currentTarget.value.replace(/\D/g, ""))} onBlur={() => setSetting("budget", total)} placeholder="e.g. 2500000" /></label>
      <div class="figs">
        <div><b>{inr(committed)}</b><span>Committed</span></div>
        <div><b>{inr(paid)}</b><span>Paid</span></div>
        <div><b style={{ color: budget && committed > budget ? "var(--bad)" : undefined }}>{budget ? inr(budget - committed) : "-"}</b><span>{budget && committed > budget ? "Over" : "Left"}</span></div>
      </div>
      <div class="sect"><h2>By type</h2></div>
      <div class="list">
        {kinds.length === 0 && <div class="row muted">Add bookings to see spending by type.</div>}
        {kinds.map(([k, label]) => {
          const c = live.filter((b) => b.kind === k).reduce((n, b) => n + b.total, 0), plan = parseInt(setting("plan_" + k), 10) || 0;
          return (
            <div class="row" key={k} style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <b>{label}</b>
                <span class="small" style={{ color: plan && c > plan ? "var(--bad)" : "var(--muted)" }}>{inr(c)} of</span>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <div class="grow"><Progress value={c} max={plan || c} /></div>
                <input class="search" style={{ margin: 0, width: 110, minHeight: 38, padding: "0 10px" }} inputMode="numeric" defaultValue={plan || ""} placeholder="Plan ₹" aria-label={`${label} planned amount`} onBlur={(e) => setSetting("plan_" + k, e.currentTarget.value.replace(/\D/g, ""))} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function Bookings() {
  const [view, setView] = useState<"list" | "budget">("list"); const [f, setF] = useState("all");
  const [sheet, setSheet] = useState<Booking | null | undefined>(undefined);
  const list = [...db.value.bookings].filter((b) => f === "all" || (f === "due" ? pendingOf(b) > 0 : b.status === f))
    .sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9"));
  return (
    <div class="page">
      <div class="top"><h1>Bookings</h1></div>
      <div style={{ marginBottom: 14 }}><Seg value={view} options={[["list", "Vendors"], ["budget", "Budget"]]} onChange={setView} /></div>
      {view === "budget" ? <Budget /> : <>
        <div class="chips">{[["all", "All"], ["due", "Payment due"], ["enquiry", "Enquiry"], ["booked", "Booked"], ["done", "Done"]].map(([v, l]) => <button class={f === v ? "on" : ""} onClick={() => setF(v)}>{l}</button>)}</div>
        {list.length === 0 ? <Empty title="No bookings" hint="Tap + to add a venue, caterer, decorator…" /> : <div class="list">{list.map((b) => <BookingRow key={b.id} b={b} onOpen={() => setSheet(b)} />)}</div>}
        <Fab label="Add booking" onClick={() => setSheet(null)} />
      </>}
      {sheet !== undefined && <BookingSheet booking={sheet ?? undefined} onClose={() => setSheet(undefined)} />}
    </div>
  );
}
