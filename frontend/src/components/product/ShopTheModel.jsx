import { useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { cdn, inr } from "@/lib/format";
import { fitPiecePrice } from "@/lib/fest";
import LookFrame from "./LookFrame";
import SizeRow from "./SizeRow";

// Full-screen "Shop the model": the look photo large, each piece with its own size and add button, or the whole fit at once.
export default function ShopTheModel({ f, open, onOpenChange }) {
  const { addToCart, sizeFor, config } = useStore();
  const [on, setOn] = useState(null);
  const [sizes, setSizes] = useState({});
  const sz = (p) => sizes[p.id] || sizeFor(p);
  const [miss, setMiss] = useState([]);
  const [done, setDone] = useState({});
  const [top, bottom] = f.pieces;
  const full = f.pieces.reduce((s, p) => s + p.price, 0);
  const setPrice = f.pieces.reduce((s, p) => s + fitPiecePrice(p, config, f.percent), 0);
  const flash = (k) => { setDone((d) => ({ ...d, [k]: true })); setTimeout(() => setDone((d) => ({ ...d, [k]: false })), 2000); };
  const addOne = (p) => {
    if (!sz(p)) { setMiss([p.id]); return toast.error(`Pick a size for ${p.name}`); }
    addToCart(p, p.colors[0].name, sz(p), 1, false); flash(p.id);
  };
  const addAll = () => {
    const need = f.pieces.filter((p) => !sz(p));
    if (need.length) { setMiss(need.map((p) => p.id)); return toast.error(`Pick a size for ${need.map((p) => p.name).join(" & ")}`); }
    f.pieces.forEach((p) => addToCart(p, p.colors[0].name, sz(p), 1, false)); flash("all");
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid={`shop-model-${f.slug}`} className="p-0 gap-0 max-w-[1000px] w-full h-[100svh] sm:h-auto sm:max-h-[92vh] overflow-y-auto overscroll-contain rounded-none border-2 border-black bg-white">
        <div className="grid md:grid-cols-[calc(min(88vh,860px)*2/3)_minmax(0,1fr)]">
          <div className="bg-[#efefed] md:sticky md:top-0 md:self-start">
            <LookFrame eager photo={f.image} top={top} bottom={bottom} active={on} setActive={setOn} testid={`shop-model-look-${f.slug}`} />
          </div>
          <div className="p-5 md:p-8 flex flex-col gap-5">
            <div>
              <p className="chip text-[var(--brand)]">Shop the model · {f.pieces.length} pieces</p>
              <DialogTitle className="font-display text-3xl md:text-4xl uppercase leading-none mt-1">{f.title}</DialogTitle>
              <DialogDescription className="text-sm text-zinc-600 mt-2">{f.tagline || "Tap a dot on the photo to see each piece."}</DialogDescription>
            </div>
            {f.pieces.map((p, i) => (
              <div key={p.id} data-testid={`shop-model-piece-${p.slug}`} onMouseEnter={() => setOn(i ? "bottom" : "top")} className={`border-2 p-3 transition-colors ${on === (i ? "bottom" : "top") ? "border-black" : "border-zinc-200"}`}>
                <div className="flex gap-3 items-center mb-3">
                  <img src={cdn(p.images[0], 160)} alt="" loading="lazy" className="h-16 w-14 object-contain bg-zinc-50" />
                  <div className="min-w-0 flex-1">
                    <p className="chip text-zinc-500">{i ? "Bottoms" : "Top"}</p>
                    <Link to={`/product/${p.slug}`} onClick={() => onOpenChange(false)} className="block font-bold text-sm truncate hover:text-[var(--brand)]">{p.name}</Link>
                    <p className="font-mono text-sm">{inr(p.price)}</p>
                  </div>
                  <button type="button" data-testid={`shop-model-add-${p.slug}`} onClick={() => addOne(p)} className="btn-dark h-10 px-4 text-[11px] flex items-center gap-1.5 shrink-0">{done[p.id] ? <><Check size={13} />Added</> : "Add"}</button>
                </div>
                <SizeRow bare prefix="model" role={i ? "Bottom" : "Top"} p={p} size={sz(p)} missing={miss.includes(p.id)} setSize={(s) => { setSizes((x) => ({ ...x, [p.id]: s })); setMiss((m) => m.filter((k) => k !== p.id)); }} />
              </div>
            ))}
            <div className="flex items-end justify-between gap-3 border-t border-dashed border-zinc-300 pt-4 mt-auto sticky bottom-0 bg-white pb-[max(env(safe-area-inset-bottom),12px)]">
              <div>
                {setPrice < full && <p className="font-mono text-xs text-zinc-500 line-through">{inr(full)}</p>}
                <p data-testid={`shop-model-price-${f.slug}`} className="font-mono text-2xl font-bold leading-none">{inr(setPrice)}</p>
                {setPrice < full && <p className="text-[11px] text-green-700 mt-1">You save {inr(full - setPrice)} with the full fit</p>}
              </div>
              <button type="button" data-testid={`shop-model-add-all-${f.slug}`} onClick={addAll} className="btn-red h-12 px-6 text-xs flex items-center gap-2">{done.all ? <><Check size={15} />Added</> : "Add full fit"}</button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
