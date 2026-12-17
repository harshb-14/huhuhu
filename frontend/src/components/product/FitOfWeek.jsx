import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Flame, MousePointerClick, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { cachedGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import { inr } from "@/lib/format";
import { fitPiecePrice } from "@/lib/fest";
import LookFrame, { PieceThumbs } from "./LookFrame";
import SizeRow from "./SizeRow";
import { Busy, Sk } from "@/components/common/Skeleton";

const LABEL = { this_week: (n) => `Most shared this week · ${n} share${n === 1 ? "" : "s"}`, last_week: (n) => `Last week's most shared · ${n} share${n === 1 ? "" : "s"}`, pick: () => "Our pick until the shares roll in" };

// Fit of the Week: the most-shared Fit Builder combo (real share counts), with sizes and a one-tap add.
export default function FitOfWeek() {
  const { addToCart, sizeFor, config } = useStore();
  const [w, setW] = useState(undefined);
  const [sizes, setSizes] = useState({});
  const sz = (p) => sizes[p.id] || sizeFor(p);
  const [miss, setMiss] = useState([]);
  const [added, setAdded] = useState(false);
  const [on, setOn] = useState(null);
  useEffect(() => { cachedGet("/fits/week").then(setW).catch(() => setW(null)); }, []);
  if (w === null) return null;
  if (w === undefined) return <Busy testid="fit-week-skeleton" className="max-w-[1400px] mx-auto px-4 md:px-8 py-14"><Sk className="h-[620px] md:h-[560px]" /></Busy>;
  const pieces = [w.top, w.bottom];
  const full = pieces.reduce((s, p) => s + p.price, 0);
  const price = pieces.reduce((s, p) => s + fitPiecePrice(p, config, w.percent), 0);
  const add = () => {
    const need = pieces.filter((p) => !sz(p));
    if (need.length) { setMiss(need.map((p) => p.id)); toast.error(`Pick a size for ${need.map((p) => p.name).join(" & ")}`); return; }
    pieces.forEach((p, i) => addToCart(p, p.colors[0].name, sz(p), 1, i === 1));
    setAdded(true); setTimeout(() => setAdded(false), 2200);
  };
  return (
    <section data-testid="fit-of-week" className="max-w-[1400px] mx-auto px-4 md:px-8 py-14 grid md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:grid-rows-[auto_1fr] gap-x-14 gap-y-6">
      <div className="min-w-0 md:col-start-2 md:self-end">
        <p className="chip text-[var(--brand)] flex items-center gap-2"><Flame size={14} />Fit of the week</p>
        <h2 className="font-display text-4xl sm:text-5xl uppercase leading-[.95] mt-2">{w.top.name.replace(/ (tee|hoodie)$/i, "")} <span className="text-[var(--brand)]">+</span> {w.bottom.name.replace(/ sweatpants$/i, "")}</h2>
        <p data-testid="fit-week-label" className="inline-block chip bg-zinc-900 text-white px-2.5 py-1.5 mt-3">{LABEL[w.source](w.shares)}</p>
        <p data-testid="fit-week-intro" className="text-sm text-zinc-600 mt-4 max-w-md">One complete outfit, top and sweatpants, styled on a real person. Pick your sizes below and add both pieces to your bag in one tap.</p>
      </div>
      <div className="md:col-start-1 md:row-start-1 md:row-span-2 max-w-[460px] w-full">
        <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-3">
          <LookFrame top={w.top} bottom={w.bottom} photo={w.photo} topLook={w.top_look} bottomLook={w.bottom_look} active={on} setActive={setOn} testid="fit-week-look" />
          <PieceThumbs top={w.top} bottom={w.bottom} active={on} setActive={setOn} testid="fit-week" labels />
        </div>
        <p data-testid="fit-week-hint" className="flex items-center gap-2 text-xs text-zinc-500 mt-3"><MousePointerClick size={14} className="text-[var(--brand)] shrink-0" />Tap a dot on the model or a piece on the right to see its name and price.</p>
      </div>
      <div className="min-w-0 md:col-start-2">
        <div className="flex flex-col gap-3 max-w-md">
          {pieces.map((p, i) => <SizeRow key={p.id} prefix="week" role={i ? "Bottom" : "Top"} p={p} size={sz(p)} missing={miss.includes(p.id)} setSize={(s) => { setSizes((x) => ({ ...x, [p.id]: s })); setMiss((m) => m.filter((k) => k !== p.id)); }} />)}
          {pieces.some((p) => !sizes[p.id] && sizeFor(p)) && <p data-testid="fit-week-usual-sizes" className="text-[11px] text-zinc-500 -mt-1">{pieces.every((p) => sz(p)) ? "Your usual sizes are picked." : "Your usual size is picked."} Tap to change.</p>}
        </div>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4 mt-6">
          <div>
            {full > price && <p className="font-mono text-xs text-zinc-500 line-through">{inr(full)}</p>}
            <p data-testid="fit-week-price" className="font-mono text-3xl font-bold leading-none">{inr(price)}</p>
          </div>
          <button data-testid="fit-week-add" onClick={add} className="btn-red h-12 px-6 text-xs flex items-center gap-2 active:scale-95 transition-transform">{added ? <><Check size={15} />Added</> : "Add the fit"}</button>
          <Link to={`/fit-builder?top=${w.top.slug}&bottom=${w.bottom.slug}`} data-testid="fit-week-remix" className="chip flex items-center gap-2 min-h-10 text-zinc-600 hover:text-black"><Shuffle size={14} />Remix it</Link>
        </div>
      </div>
    </section>
  );
}
