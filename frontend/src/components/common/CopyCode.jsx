import { useState } from "react";
import { Check, Copy, ShoppingBag } from "lucide-react";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

const copyText = async (t) => {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    const el = Object.assign(document.createElement("textarea"), { value: t });
    document.body.appendChild(el); el.select();
    const ok = document.execCommand("copy"); el.remove(); return ok;
  }
};

// One-tap copy for a coupon code, with a short "Copied" confirmation.
export default function CopyCode({ code, testid = "copy-code", className = "" }) {
  const { couponCode } = useStore();
  const [done, setDone] = useState(false);
  const copy = async () => {
    if (!(await copyText(code))) return toast.error("Couldn't copy. Long-press the code to copy it.");
    setDone(true); toast.success(couponCode === code ? `${code} copied. It's already applied in your bag.` : `${code} copied. Paste it in your bag.`);
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <button type="button" data-testid={testid} onClick={copy} aria-label={`Copy code ${code}`}
      className={`shrink-0 h-10 px-3 chip flex items-center gap-1.5 border-2 transition-colors ${done ? "bg-black border-black text-white" : "border-black text-black hover:bg-black hover:text-white"} ${className}`}>
      {done ? <><Check size={14} />Copied</> : <><Copy size={14} />Copy</>}
    </button>
  );
}

// Confirms the code is already sitting in the bag (or says how to use it if another code is applied).
export function AppliedNote({ code, testid = "code-applied", className = "" }) {
  const { couponCode } = useStore();
  const on = couponCode === code;
  return (
    <p data-testid={testid} className={`text-xs flex items-center gap-1.5 ${className}`}>
      <ShoppingBag size={13} className="shrink-0" />{on ? "Applied to your bag automatically. Unlocks on orders above ₹999." : `You have ${couponCode} in your bag. Swap it for ${code} in the bag anytime.`}
    </p>
  );
}
