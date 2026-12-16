import { useEffect } from "react";
import { Check, Gift } from "lucide-react";
import { useStore } from "@/lib/store";
import { inr } from "@/lib/format";
import { festOf, GIFT_CARDS } from "@/lib/fest";

// Optional gift wrap + handwritten note. During a live sale it becomes the festival wrap with a themed card to pick.
export default function GiftWrap() {
  const { giftWrap, setGiftWrap, giftNote, setGiftNote, giftCard, setGiftCard, quote, config } = useStore();
  const free = quote.combos?.some((c) => c.perk === "gift_wrap");
  const c = config.campaign;
  const f = festOf(config);
  const cards = c ? GIFT_CARDS[c.theme] || GIFT_CARDS[f.key] || GIFT_CARDS.classic : [];
  const price = c ? config.festive_wrap_price ?? 79 : config.gift_wrap_price || 49;
  const card = cards.includes(giftCard) ? giftCard : cards[0];
  useEffect(() => { if (giftWrap && card && card !== giftCard) setGiftCard(card); }, [giftWrap, card, giftCard, setGiftCard]);
  return (
    <div data-testid="gift-wrap" className={`border-2 transition-colors overflow-hidden ${giftWrap ? "border-zinc-900" : "border-zinc-200"}`}>
      {c && <div data-testid="gift-wrap-festive" className="fest-skin fest-surface fest-pattern px-5 py-2.5 chip flex items-center gap-2"><Gift size={12} />{f.sale} gift wrap + card</div>}
      <label className={`flex items-center gap-4 cursor-pointer p-5 ${giftWrap ? "bg-zinc-50" : ""}`}>
        <input data-testid="gift-wrap-toggle" type="checkbox" checked={giftWrap} onChange={(e) => setGiftWrap(e.target.checked)} className="h-5 w-5 accent-[var(--brand)]" />
        <Gift size={20} className="text-[var(--brand)]" />
        <span className="flex-1"><b>{c ? `Wrap it for ${c.name.replace(/\s*(drop|sale)$/i, "")}` : "Gift wrap it"}</b>
          <span className="block text-xs text-zinc-500">{c ? "Festive wrap, themed card with your note, sealed sticker, prices hidden." : "Red HuHuHu wrap, sealed sticker, prices hidden from the parcel."}</span></span>
        <span data-testid="gift-wrap-price" className="font-mono text-sm font-bold">{free ? "FREE" : `+${inr(price)}`}</span>
      </label>
      {giftWrap && (
        <div className="px-5 pb-5">
          {c && (
            <div className="mb-4">
              <p className="chip text-zinc-500 mb-2">Pick your card</p>
              <div className="grid grid-cols-3 gap-2">
                {cards.map((line, i) => (
                  <button key={line} type="button" data-testid={`gift-card-${i}`} aria-pressed={card === line} onClick={() => setGiftCard(line)}
                    className={`relative aspect-[4/5] p-2 text-left fest-surface fest-pattern flex flex-col justify-end border-2 transition-transform active:scale-95 ${card === line ? "border-black -translate-y-0.5" : "border-transparent opacity-80"}`}>
                    <span className="font-display uppercase leading-[.95] text-[15px]">{line}</span>
                    <span className="chip opacity-70 mt-1">HuHuHu</span>
                    {card === line && <span className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-white text-black grid place-items-center"><Check size={12} /></span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          <textarea data-testid="gift-note-input" maxLength={150} rows={3} value={giftNote} onChange={(e) => setGiftNote(e.target.value)}
            placeholder="Your handwritten note (we write it by hand on the card)" className="field h-auto py-3 w-full resize-none" />
          <p className="text-xs text-zinc-500 text-right">{giftNote.length}/150</p>
          <p className="chip text-zinc-500 mt-3 mb-2">Card preview</p>
          <div data-testid="gift-card-preview" className={`relative aspect-[7/5] p-5 flex flex-col overflow-hidden border-2 border-black shadow-[6px_6px_0_#000] ${c ? "fest-surface fest-pattern" : "bg-white"}`}>
            <span className={`font-display uppercase text-2xl leading-none ${c ? "" : "text-[var(--brand)]"}`}>{c ? card : "A little something"}</span>
            <span data-testid="gift-card-preview-note" className={`font-marker text-lg leading-snug mt-3 flex-1 break-words ${giftNote ? "" : "opacity-40"}`}>{giftNote || "Your note appears here, written by hand."}</span>
            <span className="flex items-end justify-between">
              <span className="chip opacity-70">Handwritten by HuHuHu</span>
              <img src={c && !["holi", "independence"].includes(festOf(config).key) ? "/logo-light-sm.webp" : "/logo-sm.webp"} alt="" className="h-8 w-auto" />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
