import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Minus, Plus, X, Truck, Gift, Tag } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { pub } from "@/lib/api";
import { cdn, inr, lineKey, stockOf } from "@/lib/format";
import PaymentLogos from "@/components/common/PaymentLogos";
import Totals from "./Totals";
import { festOf } from "@/lib/fest";
import ComboNudge from "./ComboNudge";
import LookNudge from "./LookNudge";
import { push } from "@/lib/dl";
import NudgePicks from "./NudgePicks";

function ShipMeter() {
  const { quote, config } = useStore();
  const fest = festOf(config);
  const spend = quote.total - quote.shipping;
  const left = Math.max(0, config.free_ship_at - spend);
  const pct = Math.min(100, (spend / config.free_ship_at) * 100);
  return (
    <>
    {(config.campaign || fest.festive) && <div data-testid="cart-fest-strip" className="fest-surface fest-pattern px-6 py-2.5 chip flex items-center gap-2"><Gift size={12} />{config.campaign ? `${config.campaign.name}${config.campaign.discount_percent ? `: extra ${config.campaign.discount_percent}% off applied on eligible pieces` : " is live"}` : `${fest.greet} · ${fest.sale}`}</div>}
    <div data-testid="free-shipping-meter" className="px-6 py-4 border-b border-zinc-200 bg-zinc-50">
      <p className="text-sm flex items-center gap-2">
        <Truck size={16} className="text-[var(--brand)]" />
        {left > 0 ? <>Add <b className="text-black">{inr(left)}</b> more for <b>FREE shipping</b></> : <b className="text-green-600">You unlocked FREE shipping!</b>}
      </p>
      <div className="h-1.5 bg-zinc-200 mt-3 overflow-hidden"><div className="h-full bg-[var(--brand)] transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>
    </div>
    </>
  );
}

const pick = (p) => { for (const s of ["M", "L", "S", "XL", "XXL"]) for (const c of p.colors) if (stockOf(p, c.name, s)) return [c.name, s]; return null; };

function Upsell() {
  const { cart, addToCart, quote } = useStore();
  const [list, setList] = useState([]);
  const { category, collection } = quote.hint || {};
  useEffect(() => {
    const params = collection ? { collection, limit: 8 } : category ? { category, sort: "popular", limit: 8 } : { tag: "trending", limit: 8 };
    pub.get("/products", { params }).then((r) => setList(r.data)).catch(() => {});
  }, [category, collection]);
  const picks = list.filter((p) => !cart.some((c) => c.product_id === p.id) && pick(p)).slice(0, 3);
  if (!picks.length) return null;
  return (
    <div className="px-6 py-5 border-t border-zinc-200">
      <p className="chip text-zinc-600 mb-3 flex items-center gap-2"><Gift size={12} /> {category ? "Unlock the combo with" : "Complete the fit"}</p>
      <div className="flex gap-3 overflow-x-auto no-scrollbar">
        {picks.map((p) => (
          <div key={p.id} className="w-28 shrink-0">
            <img src={cdn(p.images[0], 240)} alt="" loading="lazy" className="h-32 w-28 object-cover" />
            <p className="text-xs font-semibold mt-1.5 line-clamp-1">{p.name}</p>
            <button data-testid={`upsell-add-${p.slug}`} onClick={() => addToCart(p, pick(p)[0], pick(p)[1], 1, false)} className="chip text-[var(--brand)] mt-1 hover:underline">+ Add {pick(p)[1]} · {inr(p.price)}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function UnlockNudge({ u }) {
  const pct = Math.max(4, Math.min(100, Math.round(((u.min - u.gap) / u.min) * 100)));
  return (
    <div data-testid="coupon-unlock-nudge" className="mt-2 border border-dashed border-[var(--brand)] bg-red-50/60 px-3 py-2.5">
      <p className="text-xs font-bold flex items-center gap-1.5"><Tag size={12} className="text-[var(--brand)]" />Add <span data-testid="coupon-unlock-gap" className="font-mono text-[var(--brand)]">{inr(u.gap)}</span> more{u.outside ? " outside your combo" : ""} to unlock your {u.perk}</p>
      <div className="h-1.5 bg-zinc-200 mt-2 overflow-hidden"><div className="h-full bg-[var(--brand)] transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>
      <NudgePicks gap={u.gap} />
    </div>
  );
}

function CouponBox() {
  const { couponCode, setCouponCode, setRef, quote } = useStore();
  const [v, setV] = useState(couponCode);
  const [rejected, setRejected] = useState("");  // why the last code was refused (the code itself is dropped, never kept or saved)
  const applied = couponCode && quote.coupon && quote.discount > 0;
  const waiting = couponCode && quote.coupon_unlock;  // valid, just needs a bigger bag
  useEffect(() => { if (couponCode) setV(couponCode); }, [couponCode]);  // a code applied elsewhere (welcome offer, link) shows up here too
  useEffect(() => {
    if (couponCode && quote.coupon_error && !quote.coupon_unlock) { setRejected(quote.coupon_error); setCouponCode(""); }
  }, [couponCode, quote.coupon_error, quote.coupon_unlock, setCouponCode]);
  const apply = async (e) => {
    e.preventDefault(); setRejected("");
    const code = v.trim().toUpperCase();
    if (/^[A-Z]{2,8}[A-Z0-9]{5}$/.test(code)) {  // a friend's personal invite code (e.g. ASHA4K7QM) typed instead of tapping their link
      try {
        const { data } = await pub.get("/referral/check", { params: { code } });
        if (data.valid) { setRef({ code: data.code, from: data.from }); setCouponCode("FRIEND100"); setV("FRIEND100"); toast.success(`${data.from} sent you ₹${data.perk} off your first order`); return; }
      } catch { /* not an invite code: try it as a normal coupon */ }
    }
    push("apply_coupon", { coupon: code });
    setCouponCode(code);
  };
  const remove = () => { setV(""); setRejected(""); setCouponCode(""); };
  return (
    <div className="mb-4">
      <form onSubmit={apply} className="flex">
        <input data-testid="coupon-input" value={v} onChange={(e) => { setV(e.target.value); setRejected(""); }} placeholder="Coupon code" aria-invalid={!!rejected} autoCapitalize="characters" autoComplete="off"
          className={`flex-1 min-w-0 bg-zinc-100 border px-3 h-10 text-sm outline-none uppercase ${rejected ? "border-red-400" : "border-zinc-200 focus:border-zinc-400"}`} />
        <button data-testid="coupon-apply-btn" disabled={!v.trim()} className="btn-dark px-4 text-xs h-10 disabled:opacity-50">Apply</button>
      </form>
      {applied && <p data-testid="coupon-success" className="text-xs text-green-600 mt-2 flex items-center gap-1"><Tag size={12} />{couponCode} applied. You saved {inr(quote.discount)}.</p>}
      {waiting && <UnlockNudge u={quote.coupon_unlock} />}
      {rejected && <p data-testid="coupon-error" role="alert" className="text-xs text-red-600 mt-2">{rejected}</p>}
      {(applied || waiting) && <button type="button" data-testid="coupon-remove" onClick={remove} className="mt-2 text-xs text-zinc-500 underline hover:text-black">Remove code</button>}
    </div>
  );
}

export default function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateQty, quote, count } = useStore();
  const nav = useNavigate();
  const mrpTotal = cart.reduce((a, i) => a + (i.mrp || i.price) * i.qty, 0);
  return (
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent data-testid="cart-drawer" side="right" className="bg-white border-zinc-200 w-full sm:max-w-md p-0 flex flex-col gap-0">
        <div className="px-6 h-16 flex items-center border-b border-zinc-200">
          <SheetTitle className="font-display text-2xl uppercase tracking-wide text-black">Your bag <span className="text-[var(--brand)]">({count})</span></SheetTitle>
        </div>
        {cart.length === 0 ? (
          <div className="flex-1 grid place-items-center text-center p-10">
            <div>
              <img src="/logo-sm.webp" alt="" width="160" height="93" className="h-20 w-auto mx-auto mb-4 opacity-90" />
              <p className="font-marker text-3xl text-[var(--brand)]">your bag is empty</p>
              <p className="text-zinc-600 mt-3 text-sm">Every outfit tells a story. Start yours.</p>
              <button data-testid="cart-shop-btn" onClick={() => { setCartOpen(false); nav("/shop?tag=trending"); }} className="btn-red h-12 px-6 mt-6 text-sm">Shop what's trending</button>
            </div>
          </div>
        ) : (
          <>
            <div data-testid="cart-scroll" className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            <ShipMeter />
            <div>
              {cart.map((i) => (
                <div key={lineKey(i)} data-testid={`cart-item-${i.slug}-${i.color}-${i.size}`} className="flex gap-4 px-6 py-5 border-b border-zinc-200">
                  <img src={cdn(i.image, 200)} alt="" className="h-28 w-[88px] object-cover" />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2">
                      <p className="font-semibold text-sm leading-tight">{i.name}</p>
                      <button data-testid={`cart-remove-${i.slug}-${i.color}-${i.size}`} onClick={() => updateQty(lineKey(i), 0)} aria-label={`Remove ${i.name}`} className="-mr-2 -mt-2 grid h-10 w-10 shrink-0 place-items-center text-zinc-500 hover:text-black"><X size={18} /></button>
                    </div>
                    <p className="chip text-zinc-500 mt-1">{i.color} / {i.size}</p>
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center border border-zinc-200">
                        <button aria-label="Decrease quantity" data-testid={`cart-dec-${i.slug}-${i.color}-${i.size}`} onClick={() => updateQty(lineKey(i), i.qty - 1)} className="h-8 w-8 grid place-items-center hover:bg-zinc-100"><Minus size={12} /></button>
                        <span className="w-8 text-center text-sm font-mono">{i.qty}</span>
                        <button aria-label="Increase quantity" data-testid={`cart-inc-${i.slug}-${i.color}-${i.size}`} onClick={() => updateQty(lineKey(i), i.qty + 1)} className="h-8 w-8 grid place-items-center hover:bg-zinc-100"><Plus size={12} /></button>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold">{inr(i.price * i.qty)}</p>
                        {i.mrp > i.price && <p className="text-xs text-zinc-500 line-through font-mono">{inr(i.mrp * i.qty)}</p>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <Upsell />
            </div>
            <ComboNudge onNavigate={() => setCartOpen(false)} />
            <LookNudge close={() => setCartOpen(false)} />
            <div className="border-t border-zinc-200 px-6 pt-6 pb-2 bg-zinc-50">
              <CouponBox />
              <Totals />
            </div>
            </div>
            <div className="border-t border-zinc-200 px-6 pb-5 pt-3 bg-zinc-50 shadow-[0_-8px_20px_-12px_rgba(0,0,0,.25)]">
              {mrpTotal + quote.shipping - quote.total > 0 && <p className="text-xs text-green-700 text-right mt-1">You're saving {inr(mrpTotal + quote.shipping - quote.total)} on this order</p>}
              <button data-testid="checkout-button" onClick={() => { setCartOpen(false); nav("/checkout"); }} className="btn-red w-full h-14 mt-2 text-sm">Checkout · {inr(quote.total)}</button>
              <PaymentLogos size="sm" className="justify-center mt-3" />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
