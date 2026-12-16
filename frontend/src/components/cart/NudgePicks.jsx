import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { pub } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cdn, inr, stockOf } from "@/lib/format";

let catalog = null;
const loadCatalog = () => (catalog ||= pub.get("/products", { params: { limit: 60, sort: "popular" } }).then((r) => r.data).catch(() => { catalog = null; return []; }));

// 2–3 in-stock designs priced just above what's missing, skipping ones that would form a combo (coupons skip combo items).
function usePicks(gap) {
  const { cart, config } = useStore();
  const [all, setAll] = useState([]);
  useEffect(() => { loadCatalog().then(setAll); }, []);
  return useMemo(() => {
    const inBag = new Set(cart.map((i) => i.product_id));
    const count = (cat) => cart.filter((i) => i.category === cat).reduce((a, i) => a + i.qty, 0);
    const combos = (config.combos || []).filter((c) => !c.collection);
    const comboNext = (cat) => combos.some((c) => c.category === cat && count(cat) % c.qty === c.qty - 1);
    const need = Math.ceil(gap / 0.9);
    return all
      .filter((p) => !inBag.has(p.id) && p.price >= need && !comboNext(p.category) && p.sizes?.some((s) => stockOf(p, p.colors?.[0]?.name, s) > 0))
      .sort((a, b) => a.price - b.price)
      .slice(0, 3);
  }, [all, cart, config.combos, gap]);
}

function Pick({ p }) {
  const { addToCart, sizeFor } = useStore();
  const [open, setOpen] = useState(false);
  const color = p.colors?.[0]?.name;
  const add = (s) => { addToCart(p, color, s, 1, false); setOpen(false); };
  const tap = () => (sizeFor(p) ? add(sizeFor(p)) : setOpen((o) => !o));
  return (
    <div data-testid={`nudge-pick-${p.slug}`} className="bg-white border border-zinc-200">
      <button type="button" onClick={tap} data-testid={`nudge-pick-add-${p.slug}`} className="w-full flex items-center gap-2 p-1.5 text-left hover:bg-zinc-50 transition-colors">
        <img src={cdn(p.images[0], 120)} alt="" loading="lazy" className="h-11 w-11 object-cover bg-zinc-100 shrink-0" />
        <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold truncate">{p.name}</span><span className="block font-mono text-[11px]">{inr(p.price)}</span></span>
        <span className="h-7 w-7 grid place-items-center bg-black text-white shrink-0"><Plus size={14} /></span>
      </button>
      {open && (
        <div data-testid={`nudge-pick-sizes-${p.slug}`} className="flex gap-1 px-1.5 pb-1.5 animate-[rise_.2s_ease_both]">
          {p.sizes.map((s) => {
            const out = stockOf(p, color, s) <= 0;
            return <button key={s} type="button" disabled={out} onClick={() => add(s)} data-testid={`nudge-pick-size-${p.slug}-${s}`} className="flex-1 h-8 text-[11px] font-bold border border-zinc-300 hover:border-black disabled:opacity-30 disabled:line-through">{s}</button>;
          })}
        </div>
      )}
    </div>
  );
}

export default function NudgePicks({ gap }) {
  const picks = usePicks(gap);
  if (!picks.length) return null;
  return (
    <div data-testid="nudge-picks" className="mt-2.5">
      <p className="chip text-[10px] text-zinc-500 mb-1.5">Add one to unlock it</p>
      <div className="flex flex-col gap-1.5">{picks.map((p) => <Pick key={p.id} p={p} />)}</div>
    </div>
  );
}
