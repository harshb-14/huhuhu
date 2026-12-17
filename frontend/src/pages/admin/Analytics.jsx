import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuthedApi } from "@/lib/api";
import { H } from "./Overview";
import { inr } from "@/lib/format";
import Kpis from "./insights/Kpis";
import Nudges from "./insights/Nudges";
import Restock from "./insights/Restock";
import ProductTable from "./insights/ProductTable";
import { RevenueBars, HourHeat, BarList } from "./insights/Charts";
import { PanelSk } from "@/components/common/Skeleton";

const LABEL = { page_view: "Visited", view_item: "Viewed a product", add_to_cart: "Added to bag", begin_checkout: "Reached checkout", purchase: "Paid" };
const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);

function useAnalytics(days) {
  const api = useAuthedApi();
  const [d, setD] = useState(null);
  useEffect(() => { api("get", `/admin/analytics?days=${days}`).then(setD).catch(() => setD(false)); }, [api, days]);
  return d;
}

// Compact funnel shown on top of every admin page.
export function FunnelStrip() {
  const d = useAnalytics(7);
  if (!d) return null;
  return (
    <Link to="/admin/analytics" data-testid="admin-funnel-strip" className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border border-zinc-200 bg-zinc-50 px-4 py-3 hover:border-zinc-900 transition-colors">
      <span className="chip text-zinc-500">Last 7 days</span>
      {d.funnel.map((s, i) => <span key={s.step} className="text-sm"><b className="font-mono">{s.sessions}</b> <span className="text-zinc-500">{LABEL[s.step]}</span>{i > 0 && <span className="text-xs text-zinc-400"> ({pct(s.sessions, d.funnel[i - 1].sessions)}%)</span>}</span>)}
    </Link>
  );
}

export function useInsights(days, tick) {
  const api = useAuthedApi();
  const [d, setD] = useState(null);
  useEffect(() => { api("get", `/admin/insights?days=${days}`).then(setD).catch(() => setD(false)); }, [api, days, tick]);
  return d;
}

function Funnel({ d }) {
  return (
    <section data-testid="insights-funnel" className="border border-zinc-200 p-6">
      <p className="font-bold mb-4">Where shoppers drop off</p>
      {d.funnel.map((s, i) => (
        <div key={s.step} data-testid={`funnel-${s.step}`} className="mb-3">
          <div className="flex justify-between text-sm"><span>{LABEL[s.step]}</span><span className="font-mono">{s.sessions}{i > 0 && ` · ${pct(s.sessions, d.funnel[i - 1].sessions)}% of previous`}</span></div>
          <div className="h-3 bg-zinc-100 mt-1"><div className="h-full bg-[var(--brand)] transition-[width] duration-700" style={{ width: `${pct(s.sessions, d.funnel[0].sessions)}%` }} /></div>
        </div>
      ))}
    </section>
  );
}

export default function Analytics() {
  const [days, setDays] = useState(30);
  const [tick, setTick] = useState(0);
  const f = useAnalytics(days);
  const d = useInsights(days, tick);
  return (
    <div data-testid="admin-analytics">
      <H sub="Your store's numbers in plain words, compared with the period before, plus what to do next. First-party data, also sent to Google Tag Manager if you add an ID in Theme & Store.">Analytics</H>
      <div className="flex gap-2 mb-6">{[1, 7, 30, 90].map((n) => <button key={n} data-testid={`analytics-days-${n}`} onClick={() => setDays(n)} className={`chip px-3 py-2 border transition-colors ${days === n ? "bg-black text-white border-black" : "border-zinc-300 hover:border-black"}`}>{n === 1 ? "Today" : `${n} days`}</button>)}</div>
      {d === null && <PanelSk rows={4} />}
      {d === false && <p className="text-red-600">Couldn't load analytics.</p>}
      {d && (
        <div className="flex flex-col gap-6">
          <Kpis k={d.kpis} prev={d.previous} />
          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3"><Nudges items={d.nudges} /></div>
            <div className="lg:col-span-2 flex flex-col gap-6">
              {f && <Funnel d={f} />}
              <section data-testid="insights-abandoned" className="border border-zinc-200 p-6"><p className="font-bold">Unfinished bags</p><p className="font-display text-3xl mt-1">{inr(d.abandoned.value)}</p><p className="text-sm text-zinc-600">in {d.abandoned.count} bags left for over an hour</p></section>
            </div>
          </div>
          <Restock items={d.restock} onDone={() => setTick((t) => t + 1)} />
          <div className="grid lg:grid-cols-2 gap-6"><RevenueBars rows={d.revenue_daily} /><HourHeat rows={d.hours} /></div>
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6">
            <BarList testid="chart-sources" raw title="Where visitors come from" rows={d.sources} field="visitors" empty="Add ?utm_source=instagram to links you share to see this." />
            <BarList testid="chart-devices" title="Phone vs laptop" rows={d.devices} field="visitors" />
            <BarList testid="chart-category" title="Sales by type" rows={d.by_category} field="revenue" fmt={inr} />
            <BarList testid="chart-sizes" title="Sizes people buy" rows={d.by_size} field="units" empty="No sales yet. This tells you which sizes to make more of." />
            <BarList testid="chart-cities" title="Top cities" rows={d.by_city} field="orders" />
            <BarList testid="chart-coupons" title="Coupons used" rows={d.coupons.map((c) => ({ name: c.code, orders: c.orders }))} field="orders" empty="No coupon orders in this period." />
            {f && <BarList testid="chart-pages" title="Top pages" rows={f.top_pages.map((p) => ({ name: p.path || "/", views: p.views }))} field="views" raw />}
          </div>
          <ProductTable rows={d.products} />
        </div>
      )}
    </div>
  );
}
