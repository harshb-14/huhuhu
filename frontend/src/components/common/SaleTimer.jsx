import { useEffect, useState } from "react";
import { Timer } from "lucide-react";

const pad = (n) => String(n).padStart(2, "0");

// Compact live timer: "Christmas Sale ends in 1d 04:12:33".
export default function SaleTimer({ to, label, testid = "sale-timer" }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  if (!s) return null;
  const d = Math.floor(s / 86400);
  return (
    <p data-testid={testid} className="inline-flex items-center gap-2 text-sm font-bold mt-2">
      <Timer size={15} className="text-[var(--plate)]" />{label} ends in
      <span className="font-mono tabular-nums bg-black text-white px-2 py-0.5">{d ? `${d}d ` : ""}{pad(Math.floor((s % 86400) / 3600))}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}</span>
    </p>
  );
}
