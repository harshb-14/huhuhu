import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { inr } from "@/lib/format";
import { H } from "./Overview";

const inp = "bg-white border border-zinc-200 h-10 px-3 text-sm outline-none focus:border-zinc-500";
const BLANK = { code: "", type: "percent", value: 10, min_subtotal: 0, description: "", active: true };

export default function Coupons() {
  const api = useAuthedApi();
  const [list, setList] = useState([]);
  const [f, setF] = useState(BLANK);
  const load = useCallback(() => api("get", "/admin/coupons").then(setList), [api]);
  useEffect(() => { load(); }, [load]);
  const save = async (body) => {
    try { await api("post", "/admin/coupons", body); toast.success(`${body.code.toUpperCase()} saved`); setF(BLANK); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.code} forever? Customers who have it won't be able to use it.`)) return;
    try { await api("delete", `/admin/coupons/${c.code}`); toast.success(`${c.code} deleted`); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const rules = (c) => [c.first_order_only && "first order only", c.requires === "referral" && "needs a friend's invite", c.requires === "student" && "verified students", c.owner_user_id && "personal reward", c.max_uses && `${c.uses || 0}/${c.max_uses} used`, c.not_with_sale && "not with sale prices"].filter(Boolean);
  return (
    <div data-testid="admin-coupons">
      <H sub="Discount codes your customers can use">Coupons</H>
      <form onSubmit={(e) => { e.preventDefault(); save({ ...f, value: Number(f.value), min_subtotal: Number(f.min_subtotal) }); }} className="border border-zinc-200 p-5 grid grid-cols-2 md:grid-cols-6 gap-3 items-end mb-8">
        <input data-testid="coupon-code-input" required placeholder="CODE" className={`${inp} uppercase`} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        <select data-testid="coupon-type-select" className={inp} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="percent">% off</option><option value="flat">₹ flat off</option></select>
        <input data-testid="coupon-value-input" type="number" min={1} required placeholder="Value" className={inp} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
        <input data-testid="coupon-min-input" type="number" min={0} placeholder="Min order ₹" className={inp} value={f.min_subtotal} onChange={(e) => setF({ ...f, min_subtotal: e.target.value })} />
        <input data-testid="coupon-desc-input" placeholder="Description" className={inp} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <button data-testid="coupon-save-btn" className="btn-red h-10 text-xs">Save code</button>
      </form>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((c) => (
          <div key={c.code} data-testid={`admin-coupon-${c.code}`} className={`border border-dashed p-5 ${c.active ? "border-zinc-400" : "border-zinc-200 opacity-50"}`}>
            <div className="flex justify-between"><p className="font-mono text-xl font-bold">{c.code}</p><span className={`chip ${c.active ? "text-green-600" : "text-zinc-500"}`}>{c.active ? "active" : "off"}</span></div>
            <p className="text-sm text-zinc-600 mt-2">{c.type === "percent" ? `${c.value}% off` : `${inr(c.value)} off`}{c.min_subtotal ? ` on ${inr(c.min_subtotal)}+` : ""}</p>
            {rules(c).length > 0 && <p className="text-xs text-zinc-500 mt-1">{rules(c).join(" · ")}</p>}
            <div className="flex gap-4 mt-4">
              <button data-testid={`toggle-coupon-${c.code}`} onClick={() => save({ ...c, active: !c.active })} className="chip text-zinc-700 hover:text-[var(--brand)]">{c.active ? "Turn off" : "Turn on"}</button>
              <button data-testid={`delete-coupon-${c.code}`} aria-label={`Delete ${c.code}`} onClick={() => remove(c)} className="chip text-zinc-500 hover:text-[var(--brand)] flex items-center gap-1"><Trash2 size={12} />Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
