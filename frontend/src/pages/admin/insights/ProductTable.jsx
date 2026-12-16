import { useState } from "react";
import { inr } from "@/lib/format";

const COLS = [["views", "Views"], ["adds", "Adds"], ["add_rate", "Add %"], ["units", "Sold"], ["revenue", "Revenue"], ["stock_left", "Left"], ["days_cover", "Days left"]];
const TAG = { restock: ["Restock", "bg-[var(--brand)] text-white"], slow: ["Slow", "bg-amber-100 text-amber-800"], ok: ["OK", "bg-zinc-100 text-zinc-600"] };

export default function ProductTable({ rows }) {
  const [sort, setSort] = useState("units");
  const list = [...rows].sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1));
  return (
    <section data-testid="insights-products" className="border border-zinc-200 p-6 overflow-x-auto">
      <p className="font-bold">Every design at a glance</p>
      <p className="text-xs text-zinc-500 mb-3">Tap a column to sort. "Add %" = how many viewers added it to bag. "Days left" = stock left at the last 14 days' pace.</p>
      <table className="w-full text-sm min-w-[760px]">
        <thead><tr className="text-left text-zinc-500 border-b border-zinc-200">
          <th className="py-2 font-semibold">Design</th>
          {COLS.map(([k, l]) => <th key={k} className="py-2 text-right"><button data-testid={`sort-${k}`} onClick={() => setSort(k)} className={`chip ${sort === k ? "text-black underline" : ""}`}>{l}</button></th>)}
          <th className="py-2 text-right chip">Status</th>
        </tr></thead>
        <tbody>
          {list.map((p) => {
            const [t, c] = TAG[p.signal];
            return (
              <tr key={p.id} data-testid={`product-row-${p.slug}`} className="border-b border-zinc-100 hover:bg-zinc-50">
                <td className="py-2 flex items-center gap-2"><img src={p.image} alt="" className="h-9 w-7 object-cover" /><span className="truncate max-w-[220px]">{p.name}</span>{p.waiting > 0 && <span className="chip text-[var(--brand)]">{p.waiting} waiting</span>}</td>
                <td className="text-right font-mono">{p.views}</td><td className="text-right font-mono">{p.adds}</td>
                <td className={`text-right font-mono ${p.views >= 30 && p.add_rate < 4 ? "text-[var(--brand)]" : ""}`}>{p.add_rate}%</td>
                <td className="text-right font-mono">{p.units}</td><td className="text-right font-mono">{inr(p.revenue)}</td>
                <td className={`text-right font-mono ${p.stock_left < 10 ? "text-[var(--brand)]" : ""}`}>{p.stock_left}</td>
                <td className="text-right font-mono">{p.days_cover ?? "—"}</td>
                <td className="text-right"><span className={`chip px-2 py-0.5 ${c}`}>{t}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
