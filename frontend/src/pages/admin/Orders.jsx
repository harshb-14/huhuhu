import { Fragment, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { inr } from "@/lib/format";
import { Factory, RefreshCw, Trash2, Truck } from "lucide-react";
import { useStore } from "@/lib/store";
import { H } from "./Overview";

const STATUSES = ["placed", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"];

export default function Orders() {
  const api = useAuthedApi();
  const { me } = useStore();
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState(null);
  const load = useCallback(() => api("get", `/admin/orders${filter ? `?status=${filter}` : ""}`).then(setList), [api, filter]);
  useEffect(() => { load(); }, [load]);
  const remove = async (o) => {
    if (!window.confirm(`Delete order ${o.order_number} forever? It was never paid.`)) return;
    try { await api("delete", `/admin/orders/${o.id}`); toast.success("Deleted"); setOpen(null); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const ship = async (o) => {
    try { const r = await api("post", `/admin/orders/${o.id}/ship`); toast.success(r.awb ? `Shipped via ${r.courier} (${r.awb})` : "Sent to Shiprocket, AWB pending"); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const qk = async (o, path, ok) => {
    try { await api("post", `/admin/orders/${o.id}/qikink${path}`); toast.success(ok); } catch (e) { toast.error(errMsg(e)); }
    load();
  };
  const manualAwb = async (o) => {
    const awb = window.prompt("Tracking / AWB number"); if (!awb) return;
    const courier = window.prompt("Courier name (e.g. Delhivery)") || "";
    try { await api("patch", `/admin/orders/${o.id}`, { status: "shipped", awb, courier }); toast.success("Marked shipped"); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const setStatus = async (o, status) => {
    try { await api("patch", `/admin/orders/${o.id}`, { status }); toast.success(`${o.order_number} → ${status}`); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid="admin-orders">
      <H sub={`${list.length} orders`}>Orders</H>
      <div className="flex flex-wrap gap-2 mb-5">
        {["", ...STATUSES].map((s) => <button key={s || "all"} data-testid={`order-filter-${s || "all"}`} onClick={() => setFilter(s)} className={`chip px-3 py-2 border ${filter === s ? "bg-black text-white border-black" : "border-zinc-200 text-zinc-600"}`}>{(s || "all").replace(/_/g, " ")}</button>)}
      </div>
      <div className="border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left chip text-zinc-500"><tr><th className="p-3">Order</th><th>Date</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={6} className="p-6 text-zinc-500">No orders yet.</td></tr>}
            {list.map((o) => (
              <Fragment key={o.id}>
                <tr data-testid={`admin-order-row-${o.order_number}`} className="border-t border-zinc-200 cursor-pointer hover:bg-zinc-50" onClick={() => setOpen(open === o.id ? null : o.id)}>
                  <td className="p-3 font-mono font-bold">{o.order_number}</td>
                  <td className="text-zinc-600">{new Date(o.created_at).toLocaleDateString("en-IN")}</td>
                  <td>{o.address.name}<p className="text-xs text-zinc-500">{o.email}</p></td>
                  <td><span className={`chip ${o.payment_status === "paid" ? "text-green-600" : "text-amber-600"}`}>{o.payment_status}</span></td>
                  <td className="font-mono">{inr(o.total)}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select data-testid={`order-status-${o.order_number}`} value={o.status} onChange={(e) => setStatus(o, e.target.value)} className="bg-white border border-zinc-200 h-9 px-2 text-xs uppercase">
                      {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
                    </select>
                  </td>
                </tr>
                {open === o.id && (
                  <tr className="bg-zinc-50"><td colSpan={6} className="p-5">
                    {o.payment_status !== "paid" && me?.role === "owner" && <button data-testid={`delete-order-${o.order_number}`} onClick={() => remove(o)} className="chip text-zinc-500 hover:text-[var(--brand)] flex items-center gap-1 mb-4"><Trash2 size={12} />Delete this unpaid order</button>}
                    <div className="grid md:grid-cols-2 gap-6 text-sm">
                      <div>{o.items.map((i) => <p key={i.product_id + i.color + i.size}>{i.qty} × {i.name} ({i.color} / {i.size}) · {inr(i.price * i.qty)}</p>)}{o.coupon && <p className="text-green-600 mt-2">Coupon {o.coupon}: -{inr(o.discount)}</p>}</div>
                      <div className="text-zinc-600">
                        {o.payment_status === "paid" && o.fulfilment?.state !== "sent" && !["cancelled", "delivered"].includes(o.status) && (
                          <div className="mb-3">
                            <button data-testid={`qikink-send-${o.order_number}`} disabled={o.fulfilment?.state === "sending"} onClick={() => qk(o, "", "Sent to Qikink")} className="btn-red h-9 px-4 text-[10px] flex items-center gap-1"><Factory size={12} />{o.fulfilment?.state === "failed" ? "Retry sending to Qikink" : "Send to Qikink"}</button>
                            {o.fulfilment?.error && <p className="text-xs text-red-600 mt-1">{o.fulfilment.error}</p>}
                          </div>
                        )}
                        {o.fulfilment?.state === "sent" && (
                          <div className="mb-3 text-xs">
                            <p className="font-semibold text-zinc-900">Qikink #{o.fulfilment.qikink_order_id} · {o.fulfilment.qikink_status || "sent"}
                              <button data-testid={`qikink-sync-${o.order_number}`} aria-label="Refresh from Qikink" onClick={() => qk(o, "/sync", "Status refreshed")} className="ml-2 p-1 align-middle hover:text-[var(--brand)]"><RefreshCw size={12} /></button></p>
                            {o.fulfilment.attention && <p className="text-amber-700">{o.fulfilment.attention}</p>}
                          </div>
                        )}
                        {["placed", "processing"].includes(o.status) && o.fulfilment?.state !== "sent" && (
                          <div className="flex gap-2 mb-3">
                            <button data-testid={`ship-${o.order_number}`} onClick={() => ship(o)} className="btn-red h-9 px-4 text-[10px] flex items-center gap-1"><Truck size={12} />Ship with Shiprocket</button>
                            <button data-testid={`manual-awb-${o.order_number}`} onClick={() => manualAwb(o)} className="btn-ghost h-9 px-4 text-[10px]">Enter tracking</button>
                          </div>
                        )}
                        {o.awb && <p className="font-semibold text-zinc-900 mb-2">{o.courier} · AWB {o.awb}{o.tracking_link && <> · <a href={o.tracking_link} target="_blank" rel="noreferrer" className="underline">track</a></>}</p>}
                        {o.gift_wrap && <p data-testid={`gift-${o.order_number}`} className="font-semibold text-[var(--brand)] mb-2">{o.gift_wrap_festive ? `${o.gift_wrap_festive.toUpperCase()} ` : ""}GIFT WRAP{o.gift_card ? ` · CARD: ${o.gift_card}` : ""}{o.gift_note ? `: “${o.gift_note}”` : ""}</p>}
                        {o.address.name}, {o.address.phone}<br />{o.address.line1} {o.address.line2}<br />{o.address.city}, {o.address.state} {o.address.pincode}</div>
                    </div>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
