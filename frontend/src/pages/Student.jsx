import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Show } from "@clerk/react";
import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { useAuthedApi } from "@/lib/api";
import { useStore } from "@/lib/store";
import Seo from "@/components/common/Seo";
import { PanelSk } from "@/components/common/Skeleton";

const msg = (e) => e?.response?.data?.detail || "Something went wrong. Try again.";

function Verify() {
  const api = useAuthedApi();
  const { setCouponCode } = useStore();
  const [me, setMe] = useState(null);
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api("get", "/student/me").then(setMe).catch(() => setMe({ verified: false })); }, [api]);
  const run = async (fn) => { setBusy(true); try { await fn(); } catch (e) { toast.error(msg(e)); } finally { setBusy(false); } };
  const start = (e) => { e.preventDefault(); run(async () => { await api("post", "/student/start", { email }); setStep("code"); toast.success("Code sent. Check your college inbox."); }); };
  const verify = (e) => { e.preventDefault(); run(async () => { const r = await api("post", "/student/verify", { code }); setMe({ verified: true, email, expires_at: r.expires_at }); setCouponCode(r.code); toast.success("You're verified. ₹100 off is in your bag."); }); };
  if (!me) return <PanelSk rows={2} className="mt-8" />;
  if (me.verified) return (
    <div data-testid="student-ok" className="mt-8 border-2 border-green-600 p-6">
      <p className="font-semibold flex items-center gap-2"><GraduationCap size={18} />You're a verified student{me.email ? ` (${me.email})` : ""}.</p>
      <p className="text-sm text-zinc-600 mt-2">Use <b className="font-mono">STUDENT10</b> in your bag for ₹100 off orders of ₹999+.</p>
      <button onClick={() => { setCouponCode("STUDENT10"); toast.success("STUDENT10 is in your bag"); }} className="btn-red px-6 py-3 mt-4">Put it in my bag</button>
    </div>
  );
  return (
    <form onSubmit={step === "email" ? start : verify} className="mt-8 border border-zinc-200 p-6 space-y-4">
      {step === "email" ? (
        <label className="block text-sm font-semibold">College email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.ac.in" className="mt-1 w-full border border-zinc-300 px-3 py-3 font-normal" />
          <span className="block text-xs font-normal text-zinc-500 mt-1">Ends in .ac.in, .edu.in or .edu. We only use it to verify you.</span>
        </label>
      ) : (
        <label className="block text-sm font-semibold">6-digit code sent to {email}
          <input inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="mt-1 w-full border border-zinc-300 px-3 py-3 font-mono text-2xl tracking-[0.4em]" />
          <button type="button" onClick={() => { setStep("email"); setCode(""); }} className="text-xs font-normal underline text-zinc-500 mt-1">Wrong email? Start over</button>
        </label>
      )}
      <button disabled={busy} className="btn-red py-3 w-full">{busy ? "Please wait…" : step === "email" ? "Send code" : "Verify"}</button>
    </form>
  );
}

export default function Student() {
  return (
    <div data-testid="student-page" className="max-w-[640px] mx-auto px-4 md:px-8 py-12">
      <Seo title="Student discount: ₹100 off" description="Verify your college email and get ₹100 off HuHuHu orders of ₹999+ for a year." />
      <p className="chip text-[var(--brand)]">Student discount</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-2">₹100 off.<br />Every order.</h1>
      <p className="text-zinc-600 mt-4">Verify your college email once and STUDENT10 gives ₹100 off orders of ₹999+ for a year. One college email per account. It works on single pieces, not together with combos, sale prices or another code.</p>
      <Show when="signed-in"><Verify /></Show>
      <Show when="signed-out"><Link to="/sign-in?redirect=/student" className="btn-red px-6 py-3 inline-block mt-8">Sign in to verify</Link></Show>
    </div>
  );
}
