import { useEffect, useState } from "react";
import { useAuthedApi } from "@/lib/api";
import { Link } from "react-router-dom";
import { inr } from "@/lib/format";
import { useInsights } from "./Analytics";
import Nudges from "./insights/Nudges";
import { PanelSk } from "@/components/common/Skeleton";

export const H = ({ children, sub }) => (
  <div className="mb-8"><h1 className="font-display text-4xl uppercase">{children}</h1>{sub && <p className="text-zinc-500 text-sm mt-1">{sub}</p>}</div>
);

export default function Overview() {
  const api = useAuthedApi();
  const [s, setS] = useState(null);
  useEffect(() => { api("get", "/admin/stats").then(setS); }, [api]);
  if (!s) return <PanelSk rows={4} />;
  return <OverviewBody s={s} />;
}

function OverviewBody({ s }) {
  const ins = useInsights(7, 0);
  const ints = Object.entries(s.integrations || {});
  const cards = [["Revenue", inr(s.revenue)], ["Orders", s.orders], ["Products", s.products], ["Customers", s.customers], ["Open bags", s.carts]];
  return (
    <div data-testid="admin-overview">
      <H sub="How the store's doing right now">Overview</H>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map(([l, v]) => <div key={l} className="border border-zinc-200 bg-zinc-50 p-6"><p className="chip text-zinc-500">{l}</p><p data-testid={`stat-${l.toLowerCase()}`} className="font-display text-4xl mt-2">{v}</p></div>)}
      </div>
      <div className="flex flex-wrap gap-2 mt-4">{ints.map(([k, v]) => <span key={k} data-testid={`integration-${k}`} className={`chip px-3 py-1.5 border ${v ? "border-green-600 text-green-700" : "border-zinc-300 text-zinc-500"}`}>{k}: {v ? "connected" : "not connected"}</span>)}</div>
      {ins && (
        <div className="mt-8">
          {ins.restock.length > 0 && <Link to="/admin/analytics#restock" data-testid="overview-restock-alert" className="block mb-4 bg-[var(--brand)] text-white px-5 py-3 font-semibold text-sm hover:opacity-90">{ins.restock.length} design{ins.restock.length > 1 ? "s" : ""} need restocking: {ins.restock.map((p) => p.name).join(", ")}</Link>}
          <Nudges items={ins.nudges} limit={4} />
          <Link to="/admin/analytics" data-testid="overview-see-all-insights" className="chip mt-3 inline-block underline">See full analytics</Link>
        </div>
      )}
      <div className="grid lg:grid-cols-2 gap-6 mt-8">
        <div className="border border-zinc-200 p-6">
          <p className="font-bold mb-4">Recent orders</p>
          {s.recent.length === 0 && <p className="text-sm text-zinc-500">No orders yet.</p>}
          {s.recent.map((o) => <div key={o.id} className="flex justify-between py-2.5 border-b border-zinc-200 text-sm"><span className="font-mono">{o.order_number}</span><span className="text-zinc-600">{o.address.name}</span><span className="chip">{o.status}</span><span className="font-mono">{inr(o.total)}</span></div>)}
        </div>
        <div className="border border-zinc-200 p-6">
          <p className="font-bold mb-4">Top sellers</p>
          {s.top.map((p) => <div key={p.name} className="flex items-center gap-3 py-2 border-b border-zinc-200 text-sm"><img src={p.images[0]} alt="" className="h-10 w-8 object-cover" /><span className="flex-1">{p.name}</span><span className="font-mono text-zinc-600">{p.sold} sold</span></div>)}
          {s.low_stock.length > 0 && <><p className="font-bold mt-6 mb-2 text-amber-600">Low stock</p>{s.low_stock.map((p) => <p key={p.slug} className="text-sm text-zinc-600">{p.name}: {p.left} left</p>)}</>}
        </div>
      </div>
    </div>
  );
}
