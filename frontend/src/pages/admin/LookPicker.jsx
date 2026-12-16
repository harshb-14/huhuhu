import { useEffect, useMemo, useState } from "react";
import { ArrowUp, X } from "lucide-react";
import { useAuthedApi } from "@/lib/api";
import { cdn, inr } from "@/lib/format";


// Pick up to 8 products for a post (blog or Instagram); order here = order shoppers see. `by` = which product field is stored.
export default function LookPicker({ value, onChange, max: MAX = 8, by = "id", title = "Shop this outfit", hint = "shown under the post so readers can buy straight away" }) {
  const api = useAuthedApi();
  const [all, setAll] = useState([]);
  const [q, setQ] = useState("");
  useEffect(() => { api("get", "/admin/products").then(setAll).catch(() => setAll([])); }, [api]);
  const byId = useMemo(() => Object.fromEntries(all.map((p) => [p[by], p])), [all, by]);
  const hits = q.trim() ? all.filter((p) => !value.includes(p[by]) && p.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
  const move = (i) => { const v = [...value]; [v[i - 1], v[i]] = [v[i], v[i - 1]]; onChange(v); };
  return (
    <div data-testid="look-picker" className="border border-zinc-200 p-4">
      <p className="text-sm font-semibold">{title} <span className="font-normal text-zinc-500">({value.length}/{MAX}) {hint}</span></p>
      <div className="flex flex-col gap-2 mt-3">
        {value.map((id, i) => {
          const p = byId[id];
          return (
            <div key={id} data-testid={`look-picked-${p?.slug || id}`} className="flex items-center gap-3 border border-zinc-200 p-2">
              {p?.images?.[0] && <img src={cdn(p.images[0], 80)} alt="" className="h-12 w-10 object-cover" />}
              <span className="flex-1 min-w-0 text-sm truncate">{p ? p.name : "Product removed"}{p && p.active === false && <span className="text-[var(--brand)]"> (hidden, won't show)</span>}</span>
              {p && <span className="text-xs text-zinc-500">{inr(p.price)}</span>}
              <button type="button" aria-label="Move up" data-testid={`look-up-${i}`} disabled={i === 0} onClick={() => move(i)} className="p-1.5 disabled:opacity-30"><ArrowUp size={14} /></button>
              <button type="button" aria-label="Remove" data-testid={`look-remove-${i}`} onClick={() => onChange(value.filter((x) => x !== id))} className="p-1.5 hover:text-[var(--brand)]"><X size={14} /></button>
            </div>
          );
        })}
      </div>
      {value.length < MAX && (
        <div className="relative mt-3">
          <input data-testid="look-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a product to add…" className="w-full border border-zinc-200 h-10 px-3 text-sm" />
          {hits.length > 0 && (
            <div className="absolute z-10 inset-x-0 top-full bg-white border border-zinc-200 shadow-lg">
              {hits.map((p) => (
                <button key={p.id} type="button" data-testid={`look-add-${p.slug}`} onClick={() => { onChange([...value, p[by]]); setQ(""); }} className="w-full flex items-center gap-3 p-2 text-left text-sm hover:bg-zinc-50">
                  {p.images?.[0] && <img src={cdn(p.images[0], 80)} alt="" className="h-10 w-8 object-cover" />}
                  <span className="flex-1 min-w-0 truncate">{p.name}{p.active === false && <span className="text-zinc-400"> · hidden</span>}</span><span className="text-xs text-zinc-500">{inr(p.price)}</span>
                </button>
              ))}
            </div>
          )}
          {q.trim() && !hits.length && <p className="text-xs text-zinc-500 mt-1">No matching product.</p>}
        </div>
      )}
    </div>
  );
}
