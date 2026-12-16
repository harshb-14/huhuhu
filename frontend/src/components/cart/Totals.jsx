import { useStore } from "@/lib/store";
import { inr } from "@/lib/format";

// Line items for the bag/checkout totals, driven by the server quote.
export default function Totals({ big = false }) {
  const { quote, couponCode } = useStore();
  const row = "flex justify-between text-zinc-600";
  return (
    <div className="space-y-1.5 text-sm">
      <div className={row}><span>Subtotal</span><span className="font-mono">{inr(quote.subtotal)}</span></div>
      {quote.combos.map((c) => (
        <div key={c.id} data-testid={`combo-line-${c.id}`} className="flex justify-between text-green-700"><span>{c.title}{c.times > 1 ? ` ×${c.times}` : ""}</span><span className="font-mono">-{inr(c.discount)}</span></div>
      ))}
      {(quote.looks || []).map((l) => (
        <div key={l.title} data-testid="look-line" className="flex justify-between text-green-700"><span className="min-w-0 truncate pr-2">Full look: {l.title}</span><span className="font-mono">-{inr(l.discount)}</span></div>
      ))}
      {quote.festival_discount > 0 && <div data-testid="festival-line" className="flex justify-between text-green-700"><span>{quote.festival}</span><span className="font-mono">-{inr(quote.festival_discount)}</span></div>}
      {quote.discount > 0 && <div className="flex justify-between text-green-700"><span>Coupon {couponCode}</span><span className="font-mono">-{inr(quote.discount)}</span></div>}
      {quote.gift_wrap && <div data-testid="giftwrap-line" className={row}><span>{quote.gift_wrap_festive ? `${quote.gift_wrap_festive} gift wrap + card` : "Gift wrap"}</span><span className="font-mono">{quote.gift_wrap_fee ? inr(quote.gift_wrap_fee) : "FREE"}</span></div>}
      <div className={row}><span>Shipping</span><span className="font-mono">{quote.shipping ? inr(quote.shipping) : "FREE"}</span></div>
      <div className={`flex justify-between font-bold pt-2 ${big ? "text-xl border-t border-zinc-200 pt-3" : "text-lg"}`}>
        <span>Total</span><span data-testid={big ? "checkout-total" : "cart-total"} className="font-mono">{inr(quote.total)}</span>
      </div>
    </div>
  );
}
