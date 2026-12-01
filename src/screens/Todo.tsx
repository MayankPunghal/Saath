import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { db, remove, save, say, uid } from "../store";
import type { Task } from "../types";
import { Empty, Fab, Field, Icon, Sheet, confirmDel, fmtDate, today, when } from "../ui";

/** Which view the Events tab shows; Home sets it to jump straight to open tasks. */
export const planView = signal<"events" | "todo">("events");

function TaskSheet({ task, onClose }: { task?: Task; onClose: () => void }) {
  const [t, setT] = useState<Task>(task ?? { id: uid(), event_id: null, text: "", assignee: "", done: false, due_date: "", note: "" });
  const set = <K extends keyof Task>(k: K, v: Task[K]) => setT((p) => ({ ...p, [k]: v }));
  const who = [...new Set(db.value.tasks.map((x) => x.assignee).filter(Boolean))];
  return (
    <Sheet title={task ? "Task" : "New task"} onClose={onClose} footer={<>
      {task && <button class="btn danger" aria-label="Delete task" onClick={() => confirmDel("this task") && (remove("tasks", t.id), onClose())}><Icon n="trash" /></button>}
      <button class="btn wide" onClick={async () => { if (!t.text.trim()) return; await save("tasks", { ...t, text: t.text.trim() }); onClose(); }}>Save</button></>}>
      <Field label="Task"><input value={t.text} onInput={(e) => set("text", e.currentTarget.value)} placeholder="Order milk for mithai" /></Field>
      <div class="two">
        <Field label="Who"><input list="who" value={t.assignee} onInput={(e) => set("assignee", e.currentTarget.value)} /><datalist id="who">{who.map((w) => <option value={w} />)}</datalist></Field>
        <Field label="Due"><input type="date" value={t.due_date ?? ""} onInput={(e) => set("due_date", e.currentTarget.value)} /></Field>
      </div>
      <Field label="Event"><select value={t.event_id ?? ""} onChange={(e) => set("event_id", e.currentTarget.value || null)}><option value="">None</option>{db.value.events.map((x) => <option value={x.id}>{x.name}</option>)}</select></Field>
      <Field label="Notes"><textarea rows={2} value={t.note ?? ""} onInput={(e) => set("note", e.currentTarget.value)} placeholder="Quantity, supplier, phone" /></Field>
    </Sheet>
  );
}

export function Todo() {
  const [sheet, setSheet] = useState<Task | null | undefined>(undefined);
  const [txt, setTxt] = useState(""); const [who, setWho] = useState(""); const [f, setF] = useState("all"); const [showDone, setShowDone] = useState(false);
  const all = db.value.tasks, now = today();
  const people = [...new Set(all.map((t) => t.assignee).filter(Boolean))];
  const mine = all.filter((t) => f === "all" || t.assignee === f);
  const open = mine.filter((t) => !t.done).sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9"));
  const done = mine.filter((t) => t.done);
  const week = new Date(Date.now() + 7 * 864e5).toLocaleDateString("en-CA");
  const buckets: [string, Task[]][] = [
    ["Overdue", open.filter((t) => t.due_date && t.due_date < now)],
    ["This week", open.filter((t) => t.due_date && t.due_date >= now && t.due_date <= week)],
    ["Later", open.filter((t) => t.due_date && t.due_date > week)],
    ["Anytime", open.filter((t) => !t.due_date)],
  ].filter(([, l]) => (l as Task[]).length > 0) as [string, Task[]][];
  const evName = (id: string | null) => db.value.events.find((e) => e.id === id)?.name;
  const add = async () => { if (!txt.trim()) return; await save("tasks", { id: uid(), event_id: null, text: txt.trim(), assignee: who.trim(), done: false, due_date: "", note: "" }); setTxt(""); };
  const Row = ({ t }: { t: Task }) => {
    const late = !t.done && t.due_date && t.due_date < now;
    const meta = [t.assignee, t.due_date && `${fmtDate(t.due_date)}${late ? " · overdue" : t.due_date >= now ? " · " + when(t.due_date) : ""}`, evName(t.event_id)].filter(Boolean);
    return (
      <div class={"task" + (t.done ? " done" : "")}>
        <button class="box" aria-label={t.done ? "Mark not done" : "Mark done"} onClick={() => { save("tasks", { ...t, done: !t.done }); if (!t.done) say("Marked done", () => save("tasks", t)); }}><i>{t.done && <Icon n="check" size={16} />}</i></button>
        <button class="grow" style={{ textAlign: "left", padding: "8px 0" }} onClick={() => setSheet(t)} aria-label={`Edit ${t.text}`}>
          <div class="tx">{t.text}</div>
          {meta.length > 0 && <div class="small" style={{ color: late ? "var(--bad)" : "var(--muted)" }}>{meta.join(" · ")}</div>}
        </button>
      </div>
    );
  };
  return (
    <>
      <div class="list"><div class="task addbar">
        <input class="grow" value={txt} onInput={(e) => setTxt(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a task" aria-label="New task" />
        <input class="who" value={who} onInput={(e) => setWho(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Who" aria-label="Who does it" />
        <button class="btn small" onClick={add} aria-label="Add task"><Icon n="add" size={20} /></button>
      </div></div>
      {people.length > 0 && <div class="chips">{["all", ...people].map((p) => <button class={f === p ? "on" : ""} onClick={() => setF(p)}>{p === "all" ? "Everyone" : p}</button>)}</div>}
      {all.length === 0 ? <Empty title="Nothing to do yet" hint="Add ration, milk for mithai, tent house, anything to remember." /> : <>
        {open.length > 0 ? buckets.map(([label, l]) => <section key={label}><div class={"grp" + (label === "Overdue" ? " bad" : "")}><span>{label}</span><span>{l.length}</span></div><div class="list">{l.map((t) => <Row key={t.id} t={t} />)}</div></section>) : <Empty title="All done" hint="Nothing left to do." />}
        {done.length > 0 && <><div class="sect"><h2>Done · {done.length}</h2><button class="link" onClick={() => setShowDone(!showDone)}>{showDone ? "Hide" : "Show"}</button></div>{showDone && <div class="list">{done.map((t) => <Row key={t.id} t={t} />)}</div>}</>}
      </>}
      <Fab label="Add task with details" onClick={() => setSheet(null)} />
      {sheet !== undefined && <TaskSheet task={sheet ?? undefined} onClose={() => setSheet(undefined)} />}
    </>
  );
}
