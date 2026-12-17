import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { pub, useAuthedApi, errMsg } from "@/lib/api";
import { inr } from "@/lib/format";
import { H } from "./Overview";
import { PanelSk } from "@/components/common/Skeleton";

const BLANK = { id: "", title: "", category: "tees", collection: "", perk: "", qty: 2, price: 1599, active: true };
let colsReq;
const useCols = () => {
  const [cols, setCols] = useState([]);
  useEffect(() => { (colsReq ||= pub.get("/collections").then((r) => r.data)).then(setCols).catch(() => {}); }, []);
  return cols;
};

function Row({ c, i, set, remove }) {
  const upd = (k, v) => set(i, { ...c, [k]: v });
  const cols = useCols();
  return (
    <div data-testid={`combo-row-${i}`} className="grid grid-cols-2 md:grid-cols-[1fr_2fr_1fr_1.3fr_70px_100px_auto_auto_auto] gap-2 items-center border border-zinc-200 p-3">
      <input data-testid={`combo-id-${i}`} value={c.id} onChange={(e) => upd("id", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="id (tees-2)" className="field" />
      <input data-testid={`combo-title-${i}`} value={c.title} onChange={(e) => upd("title", e.target.value)} placeholder="Any 2 Tees for ₹1,599" className="field" />
      <select data-testid={`combo-category-${i}`} value={c.category} onChange={(e) => upd("category", e.target.value)} className="field"><option value="tees">Tees</option><option value="hoodies">Hoodies</option><option value="sweatpants">Sweatpants</option></select>
      <select data-testid={`combo-collection-${i}`} value={c.collection || ""} onChange={(e) => upd("collection", e.target.value)} className="field"><option value="">Any collection</option>{cols.map((x) => <option key={x.slug} value={x.slug}>{x.title}</option>)}</select>
      <input data-testid={`combo-qty-${i}`} type="number" min={2} max={10} value={c.qty} onChange={(e) => upd("qty", Number(e.target.value))} className="field" />
      <input data-testid={`combo-price-${i}`} type="number" min={1} value={c.price} onChange={(e) => upd("price", Number(e.target.value))} className="field" />
      <label className="chip flex items-center gap-2" title="Free gift wrap when this combo applies"><input data-testid={`combo-giftwrap-${i}`} type="checkbox" checked={c.perk === "gift_wrap"} onChange={(e) => upd("perk", e.target.checked ? "gift_wrap" : "")} />Free wrap</label>
      <label className="chip flex items-center gap-2"><input type="checkbox" checked={c.active} onChange={(e) => upd("active", e.target.checked)} />Live</label>
      <button type="button" aria-label="Remove" onClick={() => remove(i)} className="p-2 hover:text-[var(--brand)]"><Trash2 size={16} /></button>
    </div>
  );
}

export default function Combos() {
  const api = useAuthedApi();
  const [list, setList] = useState(null);
  useEffect(() => { api("get", "/admin/combos").then(setList).catch((e) => toast.error(errMsg(e))); }, [api]);
  if (!list) return <PanelSk rows={4} />;
  const set = (i, v) => setList(list.map((c, j) => (j === i ? v : c)));
  const save = async () => {
    try { setList(await api("put", "/admin/combos", list)); toast.success("Combo offers live"); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid="admin-combos">
      <H sub="Bundle deals apply automatically in the bag, picking the priciest items first so shoppers always get the best price. Coupons don't stack on combo items.">Combo offers</H>
      <div className="space-y-2">
        {list.map((c, i) => <Row key={i} c={c} i={i} set={set} remove={(k) => setList(list.filter((_, j) => j !== k))} />)}
        {!list.length && <p className="text-sm text-zinc-500">No combos yet.</p>}
      </div>
      <div className="flex gap-3 mt-6">
        <button data-testid="combo-add-btn" onClick={() => setList([...list, { ...BLANK, id: `combo-${list.length + 1}` }])} className="btn-ghost h-11 px-5 text-xs flex items-center gap-2"><Plus size={14} />Add combo</button>
        <button data-testid="combo-save-btn" onClick={save} className="btn-red h-11 px-8 text-xs">Save & publish</button>
      </div>
      <p className="text-xs text-zinc-500 mt-4">Example: 2 tees at {inr(849)} each = {inr(1698)} → combo price {inr(1599)}.</p>
    </div>
  );
}
