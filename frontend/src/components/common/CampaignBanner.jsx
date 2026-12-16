import { Link } from "react-router-dom";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import Countdown from "./Countdown";
import { festOf } from "@/lib/fest";

// Home strip for the live or next festival drop (driven by admin campaigns).
export default function CampaignBanner() {
  const { config } = useStore();
  const c = festOf(config).drop;
  if (!c) return null;
  const live = Boolean(config.campaign);
  return (
    <Link to={`/drops/${c.slug}`} data-testid="campaign-banner" className="fest-skin block bg-zinc-950 text-white border-b-2 border-zinc-900 group">
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-5 flex flex-wrap items-center gap-x-8 gap-y-3">
        <span className="chip bg-[var(--accent)] px-3 py-1.5 flex items-center gap-1.5"><Sparkles size={12} />{live ? "Live now" : "Coming soon"}</span>
        <div className="flex-1 min-w-[200px]">
          <p className="font-display text-2xl md:text-3xl uppercase leading-none">{c.name}{c.discount_percent ? ` · extra ${c.discount_percent}% off` : ""}</p>
          <p className="text-sm text-white/70 mt-1">{live ? "Auto-applied in your bag. Limited stock." : "Get early access before it sells out."}</p>
        </div>
        <Countdown to={live ? c.ends_at : c.starts_at} dark />
        <span className="chip flex items-center gap-1 group-hover:gap-2 transition-[gap]">{live ? "Shop the drop" : "Get early access"}<ArrowUpRight size={14} /></span>
      </div>
    </Link>
  );
}
