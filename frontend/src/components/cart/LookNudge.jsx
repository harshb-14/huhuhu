import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { cdn, inr } from "@/lib/format";

// Nudge in the bag: "add 1 more piece to complete <look> and save X%".
export default function LookNudge({ close }) {
  const { quote, config } = useStore();
  const fest = config.campaign?.discount_percent >= quote.look_percent && config.campaign.discount_categories?.some((c) => c === "tees" || c === "hoodies");
  const h = quote.look_hint;
  const builder = h?.link === "/fit-builder";
  if (!h || !h.missing?.length || (quote.hint && !builder)) return null;  // named looks yield to the combo nudge; the fit nudge always shows
  return (
    <div data-testid="look-nudge" className="border-2 border-black p-3">
      {builder ? (
        <p className="text-xs font-bold">Make it a full fit: add any {quote.fit_need === "top" ? "hoodie or tee" : "sweatpants"} and get <span className="text-[var(--brand)]">{fest ? `${quote.look_percent}% off the sweatpants (tops keep the ${config.campaign.name} price)` : `${quote.look_percent}% off both`}</span>. <Link to="/fit-builder" onClick={close} data-testid="look-nudge-builder" className="underline">Build your fit</Link></p>
      ) : (
        <p className="text-xs font-bold">Complete <span className="text-[var(--brand)]">{h.title}</span>: add {h.missing.length === 1 ? "1 piece" : `${h.missing.length} pieces`} and get {quote.look_percent}% off the whole look</p>
      )}
      <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
        {h.missing.map((m) => (
          <Link key={m.slug} to={`/product/${m.slug}`} onClick={close} data-testid={`look-nudge-${m.slug}`} className="shrink-0 flex items-center gap-2 bg-zinc-50 hover:bg-zinc-100 p-1.5 pr-3">
            <img src={cdn(m.image, 80)} alt="" className="h-10 w-8 object-cover" />
            <span className="text-xs"><span className="block font-semibold line-clamp-1 max-w-[150px]">{m.name}</span><span className="font-mono">{inr(m.price)}</span></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
