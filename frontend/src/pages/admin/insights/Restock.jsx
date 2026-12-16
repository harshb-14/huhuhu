import { useState } from "react";
import { toast } from "sonner";
import { PackagePlus } from "lucide-react";
import { useAuthedApi, errMsg } from "@/lib/api";

function Row({ p, onDone }) {
  const api = useAuthedApi();
  const [size, setSize] = useState(p.batch_size);
  const pct = Math.min(100, Math.round((p.batch_sold * 100) / p.batch_size));
  const start = async () => {
    try { await api("post", `/admin/products/${p.id}/batch`, { size: Number(size) }); toast.success(`New batch of ${size} started for ${p.name}`); onDone(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid={`restock-row-${p.slug}`} className="flex flex-wrap items-center gap-4 py-3 border-b border-zinc-100">
      <img src={p.image} alt="" className="h-14 w-11 object-cover" />
      <div className="flex-1 min-w-[180px]">
        <p className="font-semibold text-sm">{p.name}</p>
        <p className="text-xs text-zinc-600">{p.signal_reason}{p.waiting ? ` ${p.waiting} waiting for sold-out sizes.` : ""}</p>
        <div className="h-2 bg-zinc-100 mt-2 max-w-xs"><div className="h-full bg-[var(--brand)]" style={{ width: `${pct}%` }} /></div>
        <p className="text-[11px] text-zinc-500 mt-1">{p.batch_sold}/{p.batch_size} sold · batch is {p.batch_age_days} days old · {p.stock_left} left</p>
      </div>
      <label className="text-xs text-zinc-600 flex items-center gap-2">New batch
        <input data-testid={`batch-size-${p.slug}`} type="number" min={5} value={size} onChange={(e) => setSize(e.target.value)} className="w-20 h-9 border border-zinc-300 px-2 font-mono" />
      </label>
      <button data-testid={`start-batch-${p.slug}`} onClick={start} disabled={Number(size) < 5} className="btn-ghost h-9 px-3 text-xs flex items-center gap-1 disabled:opacity-50"><PackagePlus size={13} />Restocked, start count</button>
    </div>
  );
}

export default function Restock({ items, onDone }) {
  return (
    <section id="restock" data-testid="insights-restock" className="border border-zinc-200 p-6">
      <p className="font-bold">Restock signals</p>
      <p className="text-xs text-zinc-500 mb-3">Flags any design that sold half its batch (40 by default) within 14 days, or will run out within a week at today's pace. After you add stock in Products, start a new count here.</p>
      {items.length ? items.map((p) => <Row key={p.id} p={p} onDone={onDone} />) : <p data-testid="restock-empty" className="text-sm text-zinc-500">Nothing needs restocking yet. Designs show up here once they sell 20 of 40 inside 14 days.</p>}
    </section>
  );
}
