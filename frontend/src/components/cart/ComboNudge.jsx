import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";

// "Add 1 more tee to unlock 3 for ₹1,499" nudges shoppers to grow the bag.
export default function ComboNudge({ onNavigate }) {
  const { quote, cart } = useStore();
  if (quote.hint) {
    const { need, title, category, collection } = quote.hint;
    return (
      <Link to={collection ? `/collections/${collection}` : `/shop?category=${category}`} onClick={onNavigate} data-testid="combo-nudge" className="flex items-center gap-3 px-6 py-3 bg-[var(--brand)] text-white text-sm hover:bg-[var(--brand-dark)] transition-colors">
        <Sparkles size={16} className="shrink-0 animate-pulse" />
        <span>Add <b>{need} more {({ tees: ["tee", "tees"], hoodies: ["hoodie", "hoodies"], sweatpants: ["sweatpants", "sweatpants"] }[category] || [category, category])[need > 1 ? 1 : 0]}</b> to unlock <b>{title}</b></span>
      </Link>
    );
  }
  if (quote.combos.length && cart.length) {
    return <p data-testid="combo-unlocked" className="px-6 py-3 bg-green-50 text-green-800 text-sm font-semibold flex items-center gap-2"><Sparkles size={16} />Combo unlocked: {quote.combos.map((c) => c.title).join(" + ")}</p>;
  }
  return null;
}
