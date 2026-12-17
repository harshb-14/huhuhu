import { Link } from "react-router-dom";
import { Heart, Star } from "lucide-react";
import { useStore } from "@/lib/store";
import { badgeText, cdn, colorStock, inr, off, stockOf, totalStock } from "@/lib/format";
import { useState } from "react";
import { ecom, itemOf } from "@/lib/dl";
import { saleOf } from "@/lib/fest";

export default function ProductCard({ p, eager = false }) {
  const { addToCart, toggleWish, inWish, config } = useStore();
  const deal = saleOf(p, config);
  const fest = deal?.campaign;
  const [color, setColor] = useState(p.colors?.[0]?.name);
  const left = totalStock(p);
  const sale = deal?.sale;
  const pct = off(p.price, p.mrp);
  const img = p.colors?.find((c) => c.name === color)?.image || p.images[0];
  return (
    <article data-testid={`product-card-${p.slug}`} className="group relative">
      <Link to={`/product/${p.slug}`} onClick={() => ecom("select_item", [itemOf(p)])} className="block relative aspect-[4/5] overflow-hidden bg-zinc-100">
        <img src={cdn(img, 500)} alt={p.name} loading={eager ? "eager" : "lazy"} decoding="async" width="500" height="625" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        {(p.boys?.[0] || p.images[1]) && <img src={cdn(p.boys?.[0] || p.images[1], 500)} draggable="false" alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-500" />}
        {badgeText(p) && <span className="absolute top-3 left-3 max-w-[calc(100%-4.5rem)] truncate chip bg-[var(--brand)] text-white px-2 py-1">{badgeText(p)}</span>}
        {fest && <span data-testid={`fest-tag-${p.slug}`} className="absolute top-12 left-3 chip bg-[var(--plate)] text-white px-2 py-1">{fest.name} · {fest.discount_percent}% off</span>}
        {left > 0 && left < 20 && <span className="absolute bottom-3 left-3 chip bg-white text-[var(--brand)] px-2 py-1">Only {left} left</span>}
        {left === 0 && <span className="absolute inset-0 grid place-items-center bg-white/70 font-display text-3xl uppercase">Sold out</span>}
      </Link>
      <button data-testid={`wishlist-toggle-${p.slug}`} aria-label="Save to wishlist" onClick={() => toggleWish(p)} className="absolute top-3 right-3 h-9 w-9 grid place-items-center bg-white/90 hover:bg-white rounded-full">
        <Heart key={inWish(p.id) ? "on" : "off"} size={16} className={inWish(p.id) ? "heart-pop fill-[var(--brand)] text-[var(--brand)]" : "text-zinc-900"} />
      </button>
      <div className="pt-3">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/product/${p.slug}`} className="font-semibold text-sm leading-snug hover:text-[var(--brand)] line-clamp-1">{p.name}</Link>
          {p.reviews_count > 0 && <span className="flex items-center gap-1 text-xs text-zinc-600 shrink-0"><Star size={11} className="fill-amber-400 text-amber-400" />{p.rating}</span>}
        </div>
        <div className="flex items-baseline gap-2 mt-1">
          {sale ? <>
            <span data-testid={`sale-price-${p.slug}`} className="font-mono font-bold text-[var(--plate)]">{inr(sale)}</span>
            <span data-testid={`was-price-${p.slug}`} className="font-mono text-xs text-zinc-500 line-through">{inr(deal.was)}</span>
            <span className="text-xs font-extrabold text-[var(--plate)]">{deal.pct}% OFF</span>
          </> : <span className="font-mono font-bold">{inr(p.price)}</span>}
          {!sale && pct > 0 && <><span className="font-mono text-xs text-zinc-400 line-through">{inr(p.mrp)}</span><span className="text-xs font-extrabold text-[var(--brand)]">{pct}% OFF</span></>}
        </div>
        {sale && <p className="text-[10px] text-zinc-500 mt-0.5">Applied in bag · combo offers priced separately</p>}
        {p.colors?.length > 1 && (
          <div className="flex gap-1.5 mt-2">
            {p.colors.map((c) => (
              <button key={c.name} title={c.name} aria-label={c.name} data-testid={`card-color-${p.slug}-${c.name}`} onClick={() => setColor(c.name)} disabled={!colorStock(p, c.name)}
                className={`relative h-5 w-5 rounded-full border after:absolute after:-inset-2 after:content-[''] ${color === c.name ? "ring-2 ring-offset-1 ring-zinc-900" : "border-zinc-300"} disabled:opacity-30`} style={{ background: c.hex }} />
            ))}
          </div>
        )}
        {left > 0 && (
          <div className="flex gap-1 mt-2.5" data-testid={`quick-add-${p.slug}`}>
            {p.sizes.map((s) => (
              <button key={s} disabled={!stockOf(p, color, s)} data-testid={`quick-add-${p.slug}-${s}`} onClick={() => addToCart(p, color, s)}
                className="flex-1 h-9 text-[11px] font-bold border border-zinc-300 hover:bg-zinc-900 hover:text-white hover:border-zinc-900 disabled:opacity-25 disabled:line-through disabled:pointer-events-none transition-colors">{s}</button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
