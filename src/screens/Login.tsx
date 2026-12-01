import { useState } from "preact/hooks";
import { signIn, signUp, validUser } from "../store";
import { Field, Logo } from "../ui";

export function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [code, setCode] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault(); setErr("");
    if (!validUser(u)) return setErr("Username: 3–24 letters, numbers, . _ -");
    if (p.length < 6) return setErr("Password needs at least 6 characters");
    if (mode === "up" && code.trim().length < 4) return setErr("Family code needs at least 4 characters");
    setBusy(true);
    try { mode === "in" ? await signIn(u, p) : await signUp(u, p, code); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form class="auth" onSubmit={submit}>
      <Logo size={52} />
      <h1>{mode === "in" ? "Welcome back" : "Join your family"}</h1>
      <Field label="Username"><input value={u} onInput={(e) => setU(e.currentTarget.value)} autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck={false} /></Field>
      <Field label="Password"><input type="password" value={p} onInput={(e) => setP(e.currentTarget.value)} autocomplete={mode === "in" ? "current-password" : "new-password"} /></Field>
      {mode === "up" && <Field label="Family code"><input value={code} onInput={(e) => setCode(e.currentTarget.value)} autocomplete="off" placeholder="First person picks it, others enter it" /></Field>}
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn" type="submit" disabled={busy}>{busy ? "Please wait" : mode === "in" ? "Sign in" : "Create account"}</button>
      <button type="button" class="link alt" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(""); }}>{mode === "in" ? "New here? Create account" : "Have an account? Sign in"}</button>
    </form>
  );
}
