import { Link } from "react-router-dom";
import { AlertTriangle, TrendingUp, Lightbulb, Trophy, ArrowRight } from "lucide-react";

const STYLE = {
  urgent: ["Act now", AlertTriangle, "border-l-[var(--brand)] bg-red-50/60", "text-[var(--brand)]"],
  opportunity: ["Money on the table", TrendingUp, "border-l-amber-500 bg-amber-50/60", "text-amber-700"],
  win: ["Nice", Trophy, "border-l-green-600 bg-green-50/60", "text-green-700"],
  tip: ["Tip", Lightbulb, "border-l-zinc-400 bg-zinc-50", "text-zinc-600"],
};

const Act = ({ a, i }) => {
  if (!a) return null;
  const cls = "chip mt-2 inline-flex items-center gap-1 text-zinc-900 hover:text-[var(--brand)] transition-colors";
  return a.to.startsWith("#")
    ? <a href={a.to} data-testid={`nudge-action-${i}`} className={cls}>{a.label}<ArrowRight size={12} /></a>
    : <Link to={a.to} data-testid={`nudge-action-${i}`} className={cls}>{a.label}<ArrowRight size={12} /></Link>;
};

export default function Nudges({ items, limit }) {
  const list = limit ? items.slice(0, limit) : items;
  return (
    <section data-testid="insights-nudges" className="border border-zinc-200 p-6">
      <div className="flex items-baseline justify-between mb-4">
        <p className="font-bold">What to do next</p>
        <span className="chip text-zinc-500">{list.length < items.length ? `${list.length} of ${items.length}` : items.length} nudges</span>
      </div>
      <div className="flex flex-col gap-2">
        {list.map((n, i) => {
          const [tag, Icon, box, tone] = STYLE[n.level];
          return (
            <div key={n.title + i} data-testid={`nudge-${i}`} className={`border-l-4 ${box} px-4 py-3 animate-[rise_.45s_ease_both]`} style={{ animationDelay: `${i * 40}ms` }}>
              <p className={`chip flex items-center gap-1.5 ${tone}`}><Icon size={12} />{tag}</p>
              <p className="font-semibold text-sm mt-1">{n.title}</p>
              <p className="text-sm text-zinc-600">{n.detail}</p>
              <Act a={n.action} i={i} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
