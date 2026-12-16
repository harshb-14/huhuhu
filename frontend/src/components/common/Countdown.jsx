import { useEffect, useState } from "react";
import { nextDrop } from "@/lib/format";

const pad = (n) => String(n).padStart(2, "0");

export default function Countdown({ className = "", to, dark = false, testid = "drop-countdown" }) {
  const target = () => (to ? new Date(to).getTime() : nextDrop().getTime());
  const [t, setT] = useState(() => target() - Date.now());
  useEffect(() => { const i = setInterval(() => setT(target() - Date.now()), 1000); return () => clearInterval(i); }, [to]); // eslint-disable-line
  const s = Math.max(0, Math.floor(t / 1000));
  const parts = [["D", Math.floor(s / 86400)], ["H", Math.floor((s % 86400) / 3600)], ["M", Math.floor((s % 3600) / 60)], ["S", s % 60]];
  return (
    <div data-testid={testid} className={`flex gap-2 ${className}`}>
      {parts.map(([l, v]) => (
        <div key={l} className={`${dark ? "bg-white/10 border-white/20" : "bg-white border-zinc-200"} border min-w-14 px-2 py-2 text-center`}>
          <p className="font-mono text-2xl font-bold leading-none">{pad(v)}</p>
          <p className={`chip mt-1 ${dark ? "text-white/70" : "text-zinc-500"}`}>{l}</p>
        </div>
      ))}
    </div>
  );
}
