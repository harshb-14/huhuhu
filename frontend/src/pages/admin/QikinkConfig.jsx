import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { Plus, Trash2 } from "lucide-react";
import { PanelSk } from "@/components/common/Skeleton";

const PRINTS = [[1, "DTG"], [17, "DTF"], [2, "Embroidery"], [3, "Screen print"], [5, "Sublimation"], [7, "Direct to film transfer"]];
const PLACEMENTS = [["fr", "Front"], ["bk", "Back"], ["lp", "Left pocket"], ["rp", "Right pocket"], ["ls", "Left sleeve"], ["rs", "Right sleeve"]];
const BLANK = { code: "", placement: "fr", width_inches: 10, height_inches: 12, design_link: "", mockup_link: "" };

export default function QikinkConfig({ product, onClose }) {
  const api = useAuthedApi();
  const [cfg, setCfg] = useState(null);
  useEffect(() => { api("get", `/admin/products/${product.id}/qikink`).then(setCfg); }, [api, product.id]);
  if (!cfg) return <PanelSk rows={5} className="p-6" />;
  const set = (patch) => setCfg({ ...cfg, ...patch });
  const setDesign = (i, patch) => set({ designs: cfg.designs.map((d, j) => (j === i ? { ...d, ...patch } : d)) });
  const save = async () => {
    try { await api("put", `/admin/products/${product.id}/qikink`, cfg); toast.success("Qikink settings saved"); onClose(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const inp = "field h-10 w-full text-sm";
  return (
    <div data-testid="qikink-config" className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
      <p className="text-xs text-zinc-500">SKU is built as <b>prefix-colourcode-size</b> (e.g. MVnHs-Wh-S). Get the prefix and colour codes from the product page in your Qikink catalogue.</p>
      <label className="block chip text-zinc-500">SKU prefix<input value={cfg.sku_prefix} onChange={(e) => set({ sku_prefix: e.target.value.trim() })} placeholder="MVnHs" className={`${inp} mt-1 normal-case`} /></label>
      <div>
        <p className="chip text-zinc-500 mb-1">Colour codes</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {product.colors.map((c) => (
            <label key={c.name} className="flex items-center gap-2 text-sm"><span className="h-4 w-4 rounded-full border border-zinc-300 shrink-0" style={{ background: c.hex }} />{c.name}
              <input aria-label={`${c.name} code`} value={cfg.color_codes[c.name] || ""} onChange={(e) => set({ color_codes: { ...cfg.color_codes, [c.name]: e.target.value.trim() } })} placeholder="Wh" className="field h-9 w-16 text-sm ml-auto" /></label>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.my_products} onChange={(e) => set({ my_products: e.target.checked })} />Design is already saved in Qikink “My Products” (no design upload needed)</label>
      {!cfg.my_products && (
        <>
          <label className="block chip text-zinc-500">Print type
            <select value={cfg.print_type_id} onChange={(e) => set({ print_type_id: +e.target.value })} className={`${inp} mt-1 normal-case bg-white`}>{PRINTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <div className="space-y-3">
            {cfg.designs.map((d, i) => (
              <div key={i} className="border border-zinc-200 p-3 grid grid-cols-2 gap-2">
                <input aria-label="Design code" value={d.code} onChange={(e) => setDesign(i, { code: e.target.value })} placeholder="Design code" className={inp} />
                <select aria-label="Placement" value={d.placement} onChange={(e) => setDesign(i, { placement: e.target.value })} className={`${inp} bg-white`}>{PLACEMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <input aria-label="Width in inches" type="number" step="0.5" min="0" max="16" value={d.width_inches} onChange={(e) => setDesign(i, { width_inches: +e.target.value })} placeholder="Width (in)" className={inp} />
                <input aria-label="Height in inches" type="number" step="0.5" min="0" max="20" value={d.height_inches} onChange={(e) => setDesign(i, { height_inches: +e.target.value })} placeholder="Height (in)" className={inp} />
                <input aria-label="Print file URL" value={d.design_link} onChange={(e) => setDesign(i, { design_link: e.target.value.trim() })} placeholder="Print file URL (https://…png)" className={`${inp} col-span-2`} />
                <input aria-label="Mockup URL" value={d.mockup_link} onChange={(e) => setDesign(i, { mockup_link: e.target.value.trim() })} placeholder="Mockup image URL (https://…)" className={`${inp} col-span-2`} />
                <button type="button" onClick={() => set({ designs: cfg.designs.filter((_, j) => j !== i) })} className="col-span-2 text-xs text-zinc-500 hover:text-[var(--brand)] flex items-center gap-1 justify-self-start"><Trash2 size={12} />Remove this print</button>
              </div>
            ))}
            <button type="button" onClick={() => set({ designs: [...cfg.designs, BLANK] })} className="btn-ghost h-9 px-4 text-[10px] flex items-center gap-1"><Plus size={12} />Add a print placement</button>
          </div>
        </>
      )}
      <div className="flex justify-end gap-2 pt-2"><button onClick={onClose} className="btn-ghost h-10 px-5 text-xs">Cancel</button><button data-testid="qikink-save" onClick={save} className="btn-red h-10 px-5 text-xs">Save</button></div>
    </div>
  );
}
