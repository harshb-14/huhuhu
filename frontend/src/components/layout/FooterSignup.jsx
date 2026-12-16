import CopyCode, { AppliedNote } from "@/components/common/CopyCode";
import { useJoinList } from "@/lib/useJoinList";
import { useState } from "react";
import { errMsg } from "@/lib/api";

export default function FooterSignup() {
  const join = useJoinList("footer");
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ done: false, err: "", busy: false });
  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setState({ done: false, busy: false, err: "Enter a valid email, like you@gmail.com" });
    setState({ done: false, busy: true, err: "" });
    try { await join(email); setState({ done: true, busy: false, err: "" }); }
    catch (x) { setState({ done: false, busy: false, err: errMsg(x) }); }
  };
  if (state.done) return <div data-testid="footer-signup-success" className="mt-6 text-sm border border-zinc-900 px-4 py-3 max-w-sm"><div className="flex items-center justify-between gap-3"><p>You're in. <b className="font-mono text-[var(--brand)]">WELCOME100</b> gets you ₹100 off your first order.</p><CopyCode code="WELCOME100" testid="footer-copy-code" /></div><AppliedNote code="WELCOME100" testid="footer-code-applied" className="mt-2 text-green-700" /></div>;
  return (
    <form data-testid="footer-signup-form" onSubmit={submit} noValidate className="mt-6 max-w-sm">
      <p className="chip text-zinc-700 mb-2">Drops, offers & ₹100 off</p>
      <div className="flex">
        <input data-testid="footer-signup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" aria-label="Email for drops and offers"
          className={`flex-1 h-11 border bg-white px-3 text-sm outline-none focus:border-zinc-900 ${state.err ? "border-[var(--brand)]" : "border-zinc-300"}`} />
        <button data-testid="footer-signup-submit" disabled={state.busy} className="btn-red h-11 px-5 text-xs disabled:opacity-60">{state.busy ? "..." : "Join"}</button>
      </div>
      {state.err ? <p data-testid="footer-signup-error" className="text-xs text-[var(--brand)] mt-1.5">{state.err}</p> : <p className="text-[11px] text-zinc-500 mt-1.5">Only good stuff. Unsubscribe in one tap.</p>}
    </form>
  );
}
