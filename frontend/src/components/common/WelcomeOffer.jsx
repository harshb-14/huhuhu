import CopyCode, { AppliedNote } from "@/components/common/CopyCode";
import { useJoinList } from "@/lib/useJoinList";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { toast } from "sonner";
import Logo from "@/components/common/Logo";

const KEY = "hu_welcome_seen";

// One-time first-order offer after 30s of browsing; captures the email lead.
const BUSY = /^\/(product|checkout|cart|account|orders|order|admin|track|sign|fit-builder)/;  // don't interrupt someone mid-purchase

export default function WelcomeOffer() {
  const { pathname } = useLocation();
  const join = useJoinList("popup");
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    if (localStorage.getItem(KEY) || BUSY.test(pathname)) return;
    const t = setTimeout(() => !document.querySelector("[role=dialog]") && setOpen(true), 30000);
    return () => clearTimeout(t);
  }, [pathname]);
  const close = () => { localStorage.setItem(KEY, "1"); setOpen(false); };
  const submit = (e) => {
    e.preventDefault();
    localStorage.setItem(KEY, "1");
    join(email).then(setCode).catch(() => setCode("WELCOME100"));
  };
  if (!open) return null;
  return (
    <div data-testid="welcome-offer" className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm grid place-items-center p-4 page-in" onClick={close}>
      <div className="relative bg-white border-2 border-zinc-900 max-w-md w-full p-8 shadow-[10px_10px_0_#18181b]" onClick={(e) => e.stopPropagation()}>
        <button data-testid="welcome-close" aria-label="Close" onClick={close} className="absolute top-3 right-3 p-1 hover:text-[var(--brand)]"><X size={20} /></button>
        <Logo className="h-14" />
        <p className="font-marker text-[var(--brand)] text-xl mt-4 -rotate-2">psst... new here?</p>
        <p className="font-display text-5xl uppercase leading-none mt-2">Get ₹100 off<br />your first fit</p>
        {code ? (
          <div className="mt-6">
            <p className="text-sm text-zinc-600">Your code:</p>
            <div className="flex items-center gap-2 mt-2"><p data-testid="welcome-code" className="flex-1 font-mono text-3xl font-bold border-2 border-dashed border-[var(--brand)] text-center py-3 select-all">{code}</p><CopyCode code={code} testid="welcome-copy-code" className="!h-[60px]" /></div>
            <AppliedNote code={code} testid="welcome-code-applied" className="mt-3 text-green-700" />
            <button onClick={() => { toast(`${code} is in your bag`); close(); }} className="btn-red w-full h-12 mt-4 text-sm">Start shopping</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-3">
            <input data-testid="welcome-email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" className="field h-12" />
            <button data-testid="welcome-submit" className="btn-red w-full h-12 text-sm">Unlock my ₹100 off</button>
            <button type="button" onClick={close} className="w-full text-xs text-zinc-500 underline">No thanks, I'll pay full price</button>
          </form>
        )}
      </div>
    </div>
  );
}
