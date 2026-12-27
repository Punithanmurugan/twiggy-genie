"use client";
import { useEffect, useState } from "react";

const field = { display: "block", width: "100%", padding: 8, margin: "6px 0", boxSizing: "border-box" as const };

export default function Home() {
  const [token, setToken] = useState("");
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ email: "", password: "", address: "", city: "Chennai", diet: "veg", allergens: "", budget: "500" });
  const [log, setLog] = useState<string[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [cart, setCart] = useState<any>({ items: [], total: 0 });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const add = (line: string) => setLog((l) => [...l, line]);

  useEffect(() => { setToken(localStorage.getItem("token") ?? ""); }, []);
  async function loadCart(t: string) {
    const r = await fetch("/api/tools/view_cart", { method: "POST", headers: { authorization: `Bearer ${t}` } });
    if (r.ok) setCart(await r.json());
    if (r.status === 401) logout();
  }
  useEffect(() => { if (token) loadCart(token); }, [token]);
  function logout() { localStorage.removeItem("token"); setToken(""); setLog([]); setHistory([]); }

  async function auth() {
    const body = signup ? { ...f, budget: Number(f.budget), allergens: f.allergens.split(",").map((a) => a.trim()).filter(Boolean) } : { email: f.email, password: f.password };
    const r = await fetch(`/api/auth/${signup ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!d.token) return alert(r.status === 401 ? "Invalid login" : "Check your details (address 3+ characters, password 8+ characters).");
    localStorage.setItem("token", d.token);
    setToken(d.token);
  }

  async function send() {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true); setText(""); add(`You: ${message}`);
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ message, history }) });
      if (!r.ok || !r.body) throw new Error(`Request failed (${r.status})`);
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop() ?? "";
        for (const e of lines.map((l) => JSON.parse(l))) {
          if (e.tool) add(`  ⚙ ${e.tool} ${JSON.stringify(e.args ?? {})} → ${e.response.error ?? "ok"}`);
          if (e.text) add(`Genie: ${e.text}`);
          if (e.error) add(`Error: ${e.error}`);
          if (e.history) setHistory(e.history);
        }
      }
    } catch (e) { add(`Error: ${(e as Error).message}`); }
    await loadCart(token);
    setBusy(false);
  }

  if (!token) return (
    <main style={{ maxWidth: 360, margin: "0 auto" }}>
      <h1>Twiggy Genie</h1>
      {(signup ? ["email", "password", "address", "allergens", "budget"] : ["email", "password"]).map((k) => (
        <input key={k} style={field} type={k === "password" ? "password" : "text"} placeholder={k === "allergens" ? "allergens, e.g. peanut, dairy" : k}
          value={f[k as keyof typeof f]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      ))}
      {signup && (["city", "diet"] as const).map((k) => (
        <select key={k} style={field} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
          {(k === "city" ? ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"] : ["veg", "jain", "eggetarian", "nonveg"]).map((o) => <option key={o}>{o}</option>)}
        </select>
      ))}
      <button style={field} onClick={auth}>{signup ? "Sign up" : "Log in"}</button>
      <button style={field} onClick={() => setSignup(!signup)}>{signup ? "I have an account" : "Create an account"}</button>
    </main>
  );

  return (
    <main>
      <h1>Twiggy Genie <button onClick={logout}>Log out</button></h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
        <section style={{ flex: "2 1 320px", minWidth: 0 }}>
          {log.map((l, i) => <p key={i} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: l.startsWith("  ⚙") ? "gray" : undefined }}>{l}</p>)}
          {busy && <p>Thinking…</p>}
          <input style={field} value={text} placeholder="Order something spicy under ₹300" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
          <button onClick={send} disabled={busy}>Send</button>
        </section>
        <aside style={{ flex: "1 1 200px" }}>
          <h2>Cart</h2>
          {cart.items.map((i: any) => <p key={i.dish_id}>{i.quantity} × {i.name}: ₹{i.price * i.quantity}</p>)}
          <b>Total: ₹{cart.total}</b>
        </aside>
      </div>
    </main>
  );
}
