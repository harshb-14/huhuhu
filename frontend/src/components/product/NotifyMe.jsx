import { useState } from "react";
import { BellRing } from "lucide-react";
import { pub, errMsg } from "@/lib/api";

// Back-in-stock request for a sold-out colour/size; emailed when admin restocks it.
export default function NotifyMe({ product, color, size }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ busy: false, done: false, err: "" });
  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setState({ busy: false, done: false, err: "Enter a valid email, like you@gmail.com" });
    setState({ busy: true, done: false, err: "" });
    try {
      await pub.post("/stock-alerts", { product_id: product.id, color, size, email: email.trim() });
      setState({ busy: false, done: true, err: "" });
    } catch (x) {
      setState({ busy: false, done: false, err: errMsg(x) });
    }
  };
  if (state.done) return <p data-testid="notify-me-success" className="mt-3 text-sm border border-zinc-900 px-4 py-3 flex items-center gap-2"><BellRing size={14} className="text-[var(--brand)]" />Done. We'll email you the moment {color} / {size} is back.</p>;
  return (
    <form data-testid="notify-me-form" onSubmit={submit} noValidate className="mt-3 border border-dashed border-zinc-400 p-4">
      <p className="text-sm font-bold flex items-center gap-2"><BellRing size={14} className="text-[var(--brand)]" />{size} in {color} is sold out</p>
      <p className="text-xs text-zinc-600 mt-1">Drop your email and we'll tell you first when it's restocked. No spam.</p>
      <div className="flex gap-2 mt-3">
        <input data-testid="notify-me-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" aria-label="Email for restock alert"
          className={`flex-1 h-11 border px-3 text-sm outline-none focus:border-zinc-900 ${state.err ? "border-[var(--brand)]" : "border-zinc-300"}`} />
        <button data-testid="notify-me-submit" disabled={state.busy} className="btn-red h-11 px-5 text-xs disabled:opacity-60">{state.busy ? "Saving..." : "Notify me"}</button>
      </div>
      {state.err && <p data-testid="notify-me-error" className="text-xs text-[var(--brand)] mt-2">{state.err}</p>}
    </form>
  );
}
