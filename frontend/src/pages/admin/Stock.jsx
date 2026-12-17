import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { cdn } from "@/lib/format";
import { H } from "./Overview";
import { PanelSk } from "@/components/common/Skeleton";

function Row({ p, onSaved }) {
  const api = useAuthedApi();
  const [stock, setStock] = useState(p.stock);
  const dirty = Object.keys(stock).some((k) => stock[k] !== p.stock[k]);
  const save = async () => {
    try { await api("patch", `/admin/products/${p.id}/stock`, { stock }); toast.success(`${p.name} updated`); onSaved(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid={`stock-row-${p.slug}`} className="border border-zinc-200 p-4">
      <div className="flex items-center gap-3 mb-3">
        {p.images?.[0] && <img src={cdn(p.images[0], 120)} alt="" className="h-12 w-12 object-cover" />}
        <p className="font-semibold text-sm flex-1">{p.name}</p>
        {dirty && <button data-testid={`stock-save-${p.slug}`} onClick={save} className="btn-red h-9 px-4 text-xs">Save</button>}
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {Object.entries(stock).map(([k, v]) => (
          <label key={k} className="text-[11px] text-zinc-500">{k.replace("|", " / ")}
            <input type="number" min={0} inputMode="numeric" data-testid={`stock-${p.slug}-${k}`} value={v}
              onChange={(e) => setStock({ ...stock, [k]: Math.max(0, parseInt(e.target.value || "0", 10)) })}
              className={`w-full h-9 border px-2 text-sm text-black ${v === 0 ? "border-[var(--brand)]" : "border-zinc-200"}`} />
          </label>
        ))}
      </div>
    </div>
  );
}

export default function Stock() {
  const api = useAuthedApi();
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const load = useCallback(() => api("get", "/admin/products").then(setList).catch(() => setList([])), [api]);
  useEffect(() => { load(); }, [load]);
  if (!list) return <PanelSk rows={4} />;
  const shown = list.filter((p) => p.active !== false && p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div data-testid="admin-stock">
      <H sub="Pieces left per colour and size. Red boxes are sold out; shoppers waiting for a size get an email when you restock it.">Stock</H>
      <input data-testid="stock-search" placeholder="Search designs" value={q} onChange={(e) => setQ(e.target.value)} className="bg-white border border-zinc-200 h-10 px-3 text-sm w-full max-w-sm mb-5" />
      <div className="flex flex-col gap-4">{shown.map((p) => <Row key={`${p.id}-${JSON.stringify(p.stock)}`} p={p} onSaved={load} />)}</div>
    </div>
  );
}
