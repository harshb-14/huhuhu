import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ShareFit from "@/components/product/ShareFit";
import FitLeaderboard from "@/components/product/FitLeaderboard";
import { Check, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { cachedGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cdn, inr, colorStock } from "@/lib/format";
import Seo from "@/components/common/Seo";
import { fitPiecePrice } from "@/lib/fest";
import LookFrame, { PieceThumbs } from "@/components/product/LookFrame";
import SizeRow from "@/components/product/SizeRow";
import { Busy, Sk } from "@/components/common/Skeleton";

const inStock = (p) => colorStock(p, p.colors[0]?.name) > 0;

function Picker({ title, items, value, onPick, testid }) {
  return (
    <div data-testid={testid}>
      <p className="chip text-zinc-500 mb-2">{title}</p>
      <div className="flex items-start gap-2 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 md:mx-0 md:px-0 pb-1">
        {items.map((p) => (
          <button key={p.id} type="button" data-testid={`${testid}-${p.slug}`} onClick={() => onPick(p)} aria-pressed={value?.id === p.id}
            className="group snap-start shrink-0 w-[92px] text-left">
            <span className={`block w-[92px] h-[115px] overflow-hidden bg-zinc-100 border-2 ${value?.id === p.id ? "border-black" : "border-transparent"}`}>
              <img src={cdn(p.images[0], 200)} alt="" loading="lazy" decoding="async" width="92" height="115" className={`h-full w-full object-cover transition-opacity ${value?.id === p.id ? "" : "opacity-70 group-hover:opacity-100"}`} />
            </span>
            <span className="block text-[11px] font-bold mt-1 line-clamp-1">{p.name}</span>
            <span className="block font-mono text-[11px] text-zinc-600">{inr(p.price)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function FitBuilder() {
  const { addToCart, sizeFor, config } = useStore();
  const [all, setAll] = useState(null);
  const [top, setTop] = useState(null);
  const [bottom, setBottom] = useState(null);
  const [sizes, setSizes] = useState({});
  const sz = (p) => sizes[p.id] || sizeFor(p);
  const [miss, setMiss] = useState([]);
  const [added, setAdded] = useState(false);
  const [on, setOn] = useState(null);
  const [params] = useSearchParams();
  const [board, setBoard] = useState(0);
  const [fits, setFits] = useState(null);
  const pct = config.look_discount_percent ?? 10;

  useEffect(() => { cachedGet("/outfits").then(setFits).catch(() => setFits([])); }, []);
  useEffect(() => { cachedGet("/products", { limit: 200, sort: "popular" }).then((d) => setAll(d.filter(inStock))).catch(() => setAll([])); }, []);
  const tops = useMemo(() => (all || []).filter((p) => p.category === "hoodies" || p.category === "tees"), [all]);
  const bottoms = useMemo(() => (all || []).filter((p) => p.category === "sweatpants"), [all]);
  useEffect(() => {  // open on a styled pair so the first view is a real look photo
    if (fits === null || top || bottom || !tops.length) return;
    const qt = tops.find((p) => p.slug === params.get("top")), qb = bottoms.find((p) => p.slug === params.get("bottom"));  // shared fit links
    const f = fits.find((x) => x.image && tops.some((p) => p.id === x.pieces[0]?.id) && bottoms.some((p) => p.id === x.pieces[1]?.id));
    setTop(qt || (f ? tops.find((p) => p.id === f.pieces[0].id) : tops[0]));
    setBottom(qb || (f ? bottoms.find((p) => p.id === f.pieces[1].id) : bottoms[0]));
  }, [fits, tops, bottoms, top, bottom, params]);

  const looks = useMemo(() => {  // styled photos: per piece (for blending) and per exact pair
    const m = { piece: {}, pair: {} };
    (fits || []).filter((f) => f.image && f.pieces.length >= 2).forEach((f) => { m.piece[f.pieces[0].id] ??= f.image; m.piece[f.pieces[1].id] ??= f.image; m.pair[`${f.pieces[0].id}|${f.pieces[1].id}`] = f.image; });
    return m;
  }, [fits]);
  const photo = top && bottom ? looks.pair[`${top.id}|${bottom.id}`] : null;
  const pieces = [top, bottom].filter(Boolean);
  const price = pieces.reduce((s, p) => s + p.price, 0);
  const fitPrice = pieces.length === 2 ? pieces.reduce((s, p) => s + fitPiecePrice(p, config, pct), 0) : price;
  const shuffle = () => { setTop(tops[Math.floor(Math.random() * tops.length)]); setBottom(bottoms[Math.floor(Math.random() * bottoms.length)]); };

  const add = () => {
    if (pieces.length < 2) return toast.error("Pick a top and sweatpants first");
    const need = pieces.filter((p) => !sz(p));
    if (need.length) { setMiss(need.map((p) => p.id)); return toast.error(`Pick a size for ${need.map((p) => p.name).join(" & ")}`); }
    pieces.forEach((p, i) => addToCart(p, p.colors[0].name, sz(p), 1, i === 1));
    setAdded(true); setTimeout(() => setAdded(false), 2200);
  };
  const pickSize = (p) => (s) => { setSizes((x) => ({ ...x, [p.id]: s })); setMiss((m) => m.filter((k) => k !== p.id)); };

  return (
    <div data-testid="fit-builder" className="max-w-[1200px] mx-auto px-4 md:px-8 py-8 md:py-12 pb-32 md:pb-12">
      <Seo title="Build your fit" description={`Mix any HuHuHu hoodie or tee with any sweatpants and get ${pct}% off the full fit.`} />
      <p className="chip text-[var(--brand)]">Fit builder</p>
      <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase leading-none mt-2">Build your fit</h1>
      <p className="text-zinc-600 mt-3 max-w-lg text-sm sm:text-base">Any top. Any sweatpants. {pct > 0 ? `${pct}% off when you take both.` : "Styled head to toe."}</p>
      {all === null || fits === null ? <Busy className="grid md:grid-cols-2 gap-8 mt-8"><Sk className="aspect-[2/3] max-h-[70vh]" /><Sk className="h-80" /></Busy> : (
        <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-8 md:gap-12 mt-8 items-start">
          <div className="md:sticky md:top-24">
            <div className="grid grid-cols-[minmax(0,1fr)_76px] md:grid-cols-[minmax(0,1fr)_96px] gap-3">
              <LookFrame eager top={top} bottom={bottom} photo={photo} topLook={top && looks.piece[top.id]} bottomLook={bottom && looks.piece[bottom.id]} active={on} setActive={setOn} testid="fit-builder-stack" />
              <PieceThumbs top={top} bottom={bottom} active={on} setActive={setOn} testid="fit-builder" />
            </div>
            <p data-testid="fit-builder-preview-note" className="text-[11px] text-zinc-500 mt-2">{photo ? "Styled look photo. Tap the dots to see each piece." : "Styled preview of your combo. Tap the dots to see each piece."}</p>
            <div className="flex items-center gap-5 mt-3">
              <button type="button" data-testid="fit-builder-shuffle" onClick={shuffle} className="chip flex items-center gap-2 py-2 text-zinc-600 hover:text-black"><Shuffle size={14} />Shuffle the fit</button>
              {top && bottom && <ShareFit fit={{ top, bottom, photo, topLook: looks.piece[top.id], bottomLook: looks.piece[bottom.id], price: fitPrice, was: price }} link={`${window.location.origin}/fit-builder?top=${top.slug}&bottom=${bottom.slug}`} onShared={() => setBoard((n) => n + 1)} />}
            </div>
          </div>
          <div className="flex flex-col gap-6">
            <Picker title={`Tops · ${tops.length}`} items={tops} value={top} onPick={(p) => { setTop(p); setOn(null); }} testid="fit-pick-top" />
            <Picker title={`Sweatpants · ${bottoms.length}`} items={bottoms} value={bottom} onPick={(p) => { setBottom(p); setOn(null); }} testid="fit-pick-bottom" />
            <div className="flex flex-col gap-4 border-t border-zinc-200 pt-5">
              {pieces.map((p, i) => <SizeRow key={p.id} role={i ? "Bottom" : "Top"} p={p} size={sz(p)} missing={miss.includes(p.id)} setSize={pickSize(p)} />)}
              {pieces.some((p) => !sizes[p.id] && sizeFor(p)) && <p data-testid="fit-builder-usual-sizes" className="text-[11px] text-zinc-500 -mt-1">{pieces.every((p) => sz(p)) ? "Your usual sizes are picked." : "Your usual size is picked."} Tap to change.</p>}
            </div>
            <div className="fixed md:static inset-x-0 bottom-0 z-30 bg-white/95 backdrop-blur md:bg-transparent border-t md:border-0 border-zinc-200 px-4 md:px-0 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] md:p-0 flex items-center justify-between gap-4">
              <div>
                {fitPrice < price && <p className="font-mono text-xs text-zinc-500 line-through">{inr(price)}</p>}
                <p data-testid="fit-builder-price" className="font-mono text-2xl font-bold leading-none">{inr(fitPrice)}</p>
                {fitPrice < price && <p className="text-[11px] text-green-700 mt-1">You save {inr(price - fitPrice)}</p>}
              </div>
              <button type="button" data-testid="fit-builder-add" onClick={add} className="btn-red h-12 px-6 text-xs flex items-center gap-2 active:scale-95 transition-transform">
                {added ? <><Check size={15} />Added</> : "Add full fit"}
              </button>
            </div>
            <Link to="/#full-fits" className="chip text-zinc-500 hover:text-black hidden md:block">Or shop our styled full fits</Link>
          </div>
        </div>
      )}
      {all && <FitLeaderboard key={board} onPick={(t, b) => { const ft = tops.find((p) => p.id === t.id), fb = bottoms.find((p) => p.id === b.id); if (ft) setTop(ft); if (fb) setBottom(fb); setOn(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
    </div>
  );
}
