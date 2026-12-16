import { useStore } from "@/lib/store";
import { festOf } from "@/lib/fest";

export default function AnnouncementBar() {
  const { config } = useStore();
  const f = festOf(config);
  const base = config.announcements?.length ? config.announcements : ["FREE SHIPPING ABOVE ₹999"];
  const msgs = f.festive && f.greet && !base.some((m) => m.toLowerCase().includes(f.greet.toLowerCase())) ? [f.greet.toUpperCase(), ...base] : base;
  const row = [...msgs, ...msgs, ...msgs];
  return (
    <div data-testid="announcement-bar" className="ann overflow-hidden h-8 flex items-center">
      <div className="marquee flex gap-12 whitespace-nowrap">
        {row.map((m, i) => <span key={i} className="chip flex items-center gap-12">{m}<span className={f.festive ? "opacity-80" : "text-[var(--brand)]"}>✦</span></span>)}
      </div>
    </div>
  );
}
