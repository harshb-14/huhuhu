import { inr } from "@/lib/format";

export function RevenueBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.revenue));
  return (
    <section data-testid="chart-revenue" className="border border-zinc-200 p-6">
      <p className="font-bold mb-4">Revenue by day</p>
      <div className="flex items-end gap-[3px] h-36">
        {rows.map((r) => (
          <div key={r.day} title={`${r.day}: ${inr(r.revenue)}`} className="flex-1 h-full flex items-end group">
            <div className="w-full bg-zinc-900 group-hover:bg-[var(--brand)] transition-colors min-h-[2px]" style={{ height: `${(r.revenue / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-zinc-500 mt-2 font-mono"><span>{rows[0]?.day}</span><span>{rows[rows.length - 1]?.day}</span></div>
    </section>
  );
}

export function HourHeat({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.visits));
  const label = (h) => `${h % 12 || 12}${h >= 12 ? "p" : "a"}`;
  return (
    <section data-testid="chart-hours" className="border border-zinc-200 p-6">
      <p className="font-bold">When shoppers visit (IST)</p>
      <p className="text-xs text-zinc-500 mb-4">Darker = busier. Red dot = an order came in at that hour. Post and launch drops just before the dark blocks.</p>
      <div className="grid grid-cols-12 gap-1">
        {rows.map((r) => (
          <div key={r.hour} title={`${label(r.hour)}: ${r.visits} visits, ${r.orders} orders`} className="relative aspect-square grid place-items-center text-[10px] font-mono"
            style={{ background: `rgba(17,17,17,${0.06 + (r.visits / max) * 0.9})`, color: r.visits / max > 0.5 ? "#fff" : "#52525b" }}>
            {label(r.hour)}{r.orders > 0 && <span className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-[var(--brand)]" />}
          </div>
        ))}
      </div>
    </section>
  );
}

export function BarList({ title, rows, field, fmt = String, testid, empty = "No data yet.", raw }) {
  const max = Math.max(1, ...rows.map((r) => r[field]));
  return (
    <section data-testid={testid} className="border border-zinc-200 p-6">
      <p className="font-bold mb-3">{title}</p>
      {rows.length ? rows.map((r) => (
        <div key={r.name} className="mb-2.5">
          <div className="flex justify-between text-sm"><span className={`truncate ${raw ? "" : "capitalize"}`}>{r.name}</span><span className="font-mono">{fmt(r[field])}</span></div>
          <div className="h-1.5 bg-zinc-100 mt-1"><div className="h-full bg-zinc-900" style={{ width: `${(r[field] / max) * 100}%` }} /></div>
        </div>
      )) : <p className="text-sm text-zinc-500">{empty}</p>}
    </section>
  );
}
