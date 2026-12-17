import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { cachedGet, peek } from "@/lib/api";
import { useStore } from "@/lib/store";
import { inr } from "@/lib/format";
import FitStack from "./FitStack";
import { fitPiecePrice } from "@/lib/fest";
import LookFrame, { PieceThumbs } from "./LookFrame";
import ShopTheModel from "./ShopTheModel";
import SizeRow from "./SizeRow";
import { Sk } from "@/components/common/Skeleton";

// "Full Fits": shown as worn (top above bottoms). Pick a size per piece; one tap adds the whole fit and the bag applies the set price.
function FitCard({ f }) {
  const { addToCart, sizeFor, config } = useStore();
  const [sizes, setSizes] = useState({});
  const sz = (p) => sizes[p.id] || sizeFor(p);
  const [miss, setMiss] = useState([]);
  const [added, setAdded] = useState(false);
  const [on, setOn] = useState(null);
  const [model, setModel] = useState(false);
  const [top, bottom] = f.pieces;
  const add = () => {
    const need = f.pieces.filter((p) => !sz(p));
    if (need.length) {
      setMiss(need.map((p) => p.id));
      toast.error(`Pick a size for ${need.map((p) => p.name).join(" & ")}`);
      return;
    }
    f.pieces.forEach((p, i) => addToCart(p, p.colors[0].name, sz(p), 1, i === f.pieces.length - 1));
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  };
  const setPrice = f.pieces.reduce((s, p) => s + fitPiecePrice(p, config, f.percent), 0);
  const save = f.price - setPrice;
  return (
    <article data-testid={`full-fit-${f.slug}`} className="hu-receipt snap-start shrink-0 w-[84vw] max-w-[400px] sm:w-[380px] bg-white text-black p-4 pb-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="chip text-[var(--brand)]">Full fit · {f.pieces.length} pieces</p>
          <h3 className="font-display text-2xl uppercase leading-none mt-1">{f.title}</h3>
        </div>
        {save > 0 && <span className="shrink-0 chip bg-[var(--brand)] text-white px-2 py-1">Save {inr(save)}</span>}
      </div>
      {f.tagline && <p className="text-xs text-zinc-600 mt-2">{f.tagline}</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-3 mt-4">
        {f.image ? <LookFrame photo={f.image} top={top} bottom={bottom} active={on} setActive={setOn} onOpen={() => setModel(true)} testid={`fit-look-${f.slug}`} /> : <FitStack top={top} bottom={bottom} testid={`fit-stack-${f.slug}`} />}
        <PieceThumbs top={top} bottom={bottom} active={on} setActive={setOn} testid={`fit-look-${f.slug}`} />
      </div>
      <div className="flex justify-center gap-6 mt-3">
        <Link to={`/product/${top.slug}`} data-testid={`fit-top-link-${f.slug}`} className="text-sm font-bold border-b-2 border-black pb-0.5 hover:text-[var(--brand)] hover:border-[var(--brand)] transition-colors">Top →</Link>
        <Link to={`/product/${bottom.slug}`} data-testid={`fit-bottom-link-${f.slug}`} className="text-sm font-bold border-b-2 border-black pb-0.5 hover:text-[var(--brand)] hover:border-[var(--brand)] transition-colors">Bottoms →</Link>
      </div>
      <div className="flex flex-col gap-3 mt-4">
        {f.pieces.slice(0, 2).map((p, i) => <SizeRow key={p.id} role={i ? "Bottom" : "Top"} p={p} size={sz(p)} missing={miss.includes(p.id)} setSize={(s) => { setSizes((x) => ({ ...x, [p.id]: s })); setMiss((m) => m.filter((k) => k !== p.id)); }} />)}
        {f.pieces.some((p) => !sizes[p.id] && sizeFor(p)) && <p data-testid={`fit-usual-sizes-${f.slug}`} className="text-[11px] text-zinc-500 -mt-1">{f.pieces.every((p) => sz(p)) ? "Your usual sizes are picked." : "Your usual size is picked."} Tap to change.</p>}
      </div>
      <div className="flex items-end justify-between gap-3 mt-5 border-t border-dashed border-zinc-300 pt-4">
        <div>
          {save > 0 && <p className="font-mono text-xs text-zinc-500 line-through">{inr(f.price)}</p>}
          <p data-testid={`full-fit-price-${f.slug}`} className="font-mono text-2xl font-bold leading-none">{inr(setPrice)}</p>
          {f.percent > 0 && <p className="text-[11px] text-zinc-500 mt-1">{config.campaign?.discount_percent ? `${config.campaign.name} price + ${f.percent}% off the rest of the fit` : `${f.percent}% off when you take the full fit`}</p>}
        </div>
        <button data-testid={`full-fit-add-${f.slug}`} onClick={add} className="btn-red h-12 px-5 text-xs flex items-center gap-2 active:scale-95 transition-transform">
          {added ? <><Check size={15} />Added</> : "Add full fit"}
        </button>
      </div>
      {f.image && model && <ShopTheModel f={f} open={model} onOpenChange={setModel} />}
    </article>
  );
}

export default function FullFits() {
  const [fits, setFits] = useState(() => peek("/outfits"));
  useEffect(() => { cachedGet("/outfits").then(setFits).catch(() => setFits([])); }, []);
  if (fits && !fits.length) return null;
  return (
    <section id="full-fits" data-testid="full-fits" className="fest-skin bg-black text-white py-14 md:py-20 scroll-mt-20">
      <div className="max-w-[1400px] mx-auto px-4 md:px-8">
        <p className="chip text-[var(--fest-gold)]">Hoodie + sweats · Tee + sweats</p>
        <h2 className="font-display text-4xl sm:text-5xl md:text-6xl uppercase leading-none mt-2">Full fits. One tap.</h2>
        <div className="flex flex-wrap items-end justify-between gap-4 mt-3">
          <p className="text-sm opacity-70 max-w-md">Styled head to toe. Pick your sizes, add the whole fit, and the set price applies in your bag.</p>
          <Link to="/fit-builder" data-testid="full-fits-builder-link" className="chip border border-white/40 px-4 py-3 flex items-center gap-2 hover:bg-white hover:text-black transition-colors"><Shuffle size={14} />Build your own fit</Link>
        </div>
      </div>
      <div className="mt-8 flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar px-4 md:px-8 pb-2 scroll-px-4">
        {fits ? fits.map((f) => <FitCard key={f.id} f={f} />) : [0, 1, 2].map((i) => <Sk key={i} dark className="shrink-0 w-[84vw] max-w-[400px] sm:w-[380px] h-[760px]" />)}
      </div>
    </section>
  );
}
