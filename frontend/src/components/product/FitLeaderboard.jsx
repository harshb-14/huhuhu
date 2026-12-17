import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { pub } from "@/lib/api";
import { cdn } from "@/lib/format";
import { Busy, Sk } from "@/components/common/Skeleton";

// Top 5 most-shared Fit Builder combos this month (real share counts). Tapping one loads it into the builder.
export default function FitLeaderboard({ onPick }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { pub.get("/fits/top").then((r) => setRows(r.data)).catch(() => setRows([])); }, []);
  if (rows === null) return <Busy testid="fit-leaderboard-skeleton" className="mt-14"><Sk className="h-40" /></Busy>;
  const month = new Date().toLocaleString("en-IN", { month: "long" });
  return (
    <section data-testid="fit-leaderboard" className="mt-14">
      <p className="chip text-[var(--brand)] flex items-center gap-2"><Trophy size={14} />Fit leaderboard</p>
      <h2 className="font-display text-3xl md:text-4xl uppercase leading-none mt-1">Most shared in {month}</h2>
      {!rows.length ? (
        <p data-testid="fit-leaderboard-empty" className="text-sm text-zinc-600 mt-4 max-w-md">No fits shared yet this month. Build one you love and tap Share my fit to put it on the board.</p>
      ) : (
        <ol className="mt-5 flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-4 md:scroll-px-0 -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-5">
          {rows.map((r, i) => (
            <li key={`${r.top.id}|${r.bottom.id}`} className="snap-start shrink-0 w-[42vw] max-w-[200px] md:w-auto md:max-w-none">
              <button type="button" data-testid={`fit-leaderboard-${i + 1}`} onClick={() => onPick(r.top, r.bottom)} className="group block w-full text-left">
                <div className="relative aspect-[2/3] bg-[#efefed] overflow-hidden border-2 border-transparent group-hover:border-black transition-colors">
                  {r.photo ? <img src={cdn(r.photo, 400)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : <>
                    <img src={cdn(r.bottom_look || r.bottom.images[0], 400)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: "inset(52% 0 0 0)" }} />
                    <img src={cdn(r.top_look || r.top.images[0], 400)} alt="" loading="lazy" decoding="async" className="absolute inset-x-0 top-0 h-[52%] w-full object-cover object-top" style={r.top_look ? { height: "100%", clipPath: "inset(0 0 48% 0)" } : undefined} />
                  </>}
                  <span className="absolute top-2 left-2 h-8 w-8 grid place-items-center bg-black text-white font-display text-lg">{i + 1}</span>
                </div>
                <p className="text-xs font-bold mt-2 line-clamp-1">{r.top.name}</p>
                <p className="text-xs text-zinc-500 line-clamp-1">+ {r.bottom.name}</p>
                <p className="chip text-zinc-500 mt-1">{r.shares} share{r.shares === 1 ? "" : "s"}</p>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
