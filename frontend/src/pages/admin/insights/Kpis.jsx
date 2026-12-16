import { inr } from "@/lib/format";

const CARDS = [
  ["revenue", "Revenue", inr], ["orders", "Orders", String], ["aov", "Avg. order", inr], ["units", "Pieces sold", String],
  ["visitors", "Visitors", String], ["conversion", "Visit to order", (v) => `${v}%`], ["repeat_rate", "Came back to buy", (v) => `${v}%`], ["discount_given", "Discounts given", inr],
];

function Delta({ now, before, invert }) {
  if (!before) return <span className="text-xs text-zinc-400">no earlier data</span>;
  const d = Math.round(((now - before) * 100) / before);
  const good = invert ? d <= 0 : d >= 0;
  return <span className={`text-xs font-bold ${good ? "text-green-700" : "text-[var(--brand)]"}`}>{d >= 0 ? "▲" : "▼"} {Math.abs(d)}% vs previous</span>;
}

export default function Kpis({ k, prev }) {
  return (
    <div data-testid="insights-kpis" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {CARDS.map(([key, label, fmt]) => (
        <div key={key} className="border border-zinc-200 bg-zinc-50 p-5 hover:border-zinc-900 transition-colors">
          <p className="chip text-zinc-500">{label}</p>
          <p data-testid={`kpi-${key}`} className="font-display text-3xl mt-1">{fmt(k[key])}</p>
          <Delta now={k[key]} before={prev[key]} invert={key === "discount_given"} />
        </div>
      ))}
    </div>
  );
}
