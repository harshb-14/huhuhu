import { stockOf, inr } from "@/lib/format";

// One row per piece: label, name, price and its in-stock sizes.
export default function SizeRow({ role, p, size, setSize, missing, bare = false, prefix = "fit" }) {
  const color = p.colors[0]?.name;
  return (
    <div data-testid={`${prefix}-piece-${p.slug}`} className="min-w-0">
      {!bare && <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs min-w-0 truncate"><span className="chip text-zinc-500 mr-1.5">{role}</span><span className="font-bold">{p.name}</span></p>
        <span className="font-mono text-xs text-zinc-500 shrink-0">{inr(p.price)}</span>
      </div>}
      <div className={`flex flex-wrap gap-1 ${bare ? "" : "mt-1.5"} ${missing ? "animate-[shake_.35s]" : ""}`}>
        {p.sizes.map((s) => {
          const ok = stockOf(p, color, s) > 0;
          return (
            <button key={s} type="button" disabled={!ok} data-testid={`${prefix}-size-${p.slug}-${s}`} onClick={() => setSize(s)}
              className={`h-9 min-w-9 px-2 text-[11px] font-bold border transition-colors disabled:opacity-30 disabled:line-through ${size === s ? "bg-black text-white border-black" : missing ? "border-[var(--brand)]" : "border-zinc-300 hover:border-black"}`}>{s}</button>
          );
        })}
      </div>
    </div>
  );
}
