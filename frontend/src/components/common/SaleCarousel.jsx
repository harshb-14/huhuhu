import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BellRing, Check } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { pub, errMsg } from "@/lib/api";
import { useStore } from "@/lib/store";
import { festOf } from "@/lib/fest";
import { cdn } from "@/lib/format";
import FestFx from "./FestFx";

const STEP = 5200;
const pics = (list, n = 4) => [...new Set(list.map((p) => p.boys?.[0] || p.girls?.[0] || p.images[0]).filter(Boolean))].slice(0, n);

// Swinging clothing hang tag with a barcode: the poster's streetwear signature.
function HangTag({ label }) {
  return (
    <span aria-hidden="true" className="hang-tag absolute z-[3] top-0 left-5 origin-top">
      <span className="block w-px h-5 mx-auto bg-white/80" />
      <span className="block bg-white text-black px-2.5 pt-2 pb-1.5 shadow-[0_8px_18px_-6px_rgba(0,0,0,.55)] [clip-path:polygon(18%_0,82%_0,100%_14%,100%_100%,0_100%,0_14%)]">
        <span className="block h-1.5 w-1.5 rounded-full bg-black/80 mx-auto mb-1.5" />
        <span className="block font-mono text-[8px] font-bold tracking-[.2em] text-center">HUHUHU®</span>
        <span className="block font-display text-sm leading-none text-center text-[var(--plate)] mt-0.5">{label}</span>
        <span className="barcode block h-3 w-12 mt-1.5" />
      </span>
    </span>
  );
}

// "Remind me" on an upcoming sale: joins the drop's early-access list, which is emailed the moment it goes live.
function RemindMe({ drop }) {
  const key = `hu_ea_${drop.slug}`;
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(() => Boolean(localStorage.getItem(key)));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await pub.post(`/campaigns/${drop.slug}/early-access`, { email, phone: "" });
      localStorage.setItem(key, "1"); setDone(true); setOpen(false);
      toast.success("Reminder set", { description: `We'll email you the moment ${drop.name} goes live.` });
    } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  if (done) return <span data-testid="sale-remind-done" className="mt-3 inline-flex items-center gap-1.5 bg-white/15 backdrop-blur text-white chip px-4 py-2.5"><Check size={13} />Reminder set</span>;
  return (
    <>
      <button type="button" data-testid="sale-remind-btn" onClick={() => setOpen(true)} className="mt-3 inline-flex items-center gap-1.5 bg-white text-black chip px-4 py-2.5 active:scale-95 transition-transform"><BellRing size={13} />Remind me</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-testid="sale-remind-sheet" className="max-w-sm rounded-none border-2 border-black">
          <DialogTitle className="font-display text-3xl uppercase leading-none">Remind me</DialogTitle>
          <DialogDescription className="text-sm text-zinc-600">One email the moment {drop.name} goes live, so you shop before it sells out. Nothing else.</DialogDescription>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <input data-testid="sale-remind-email" required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" pattern="[^@\s]+@[^@\s]+\.[^@\s]{2,}" title="Enter a valid email, like you@gmail.com" className="field h-12" />
            <button data-testid="sale-remind-submit" disabled={busy} className="btn-red h-12 text-xs">{busy ? "Saving..." : "Email me when it's live"}</button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Slide({ s, eager, near, active }) {
  const [main, setMain] = useState(0);
  return (
    <div data-testid={`sale-slide-${s.id}`} className="relative shrink-0 w-[calc(100%-36px)] snap-center aspect-[4/5] overflow-hidden bg-zinc-900">
      {s.images.map((src, n) => (
        <img key={src} src={cdn(src, 600)} alt={n === main ? s.title : ""} loading={(eager || near) && n === 0 ? "eager" : "lazy"} fetchPriority={eager && n === 0 ? "high" : "auto"} decoding="async"
          data-instant={eager && n === 0 ? "" : undefined}
          className={`absolute inset-0 h-full w-full object-cover object-top transition-[opacity,transform] duration-700 ${n === main ? "opacity-100 scale-100" : "opacity-0 scale-105"} ${active && n === main ? "ken-burns" : ""}`} />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/30" />
      {s.fx && <FestFx count={10} />}
      <HangTag label={s.tag} />
      <span className="absolute z-[3] top-3 right-3 chip bg-black/55 backdrop-blur text-white px-2.5 py-1.5 flex items-center gap-1.5">
        <span className={`h-1.5 w-1.5 rounded-full ${s.live ? "bg-[#4ade80] live-dot" : "bg-[var(--fest-gold)]"}`} />{s.badge}
      </span>
      {s.images.length > 1 && (
        <div className="absolute z-[3] right-3 top-12 flex flex-col gap-2">
          {s.images.map((src, n) => (
            <button key={src} type="button" data-testid={`sale-thumb-${s.id}-${n}`} aria-label={`Show photo ${n + 1}`} onClick={() => setMain(n)}
              className={`h-12 w-9 overflow-hidden border-2 transition-[transform,border-color] duration-200 ${n === main ? "border-white scale-105" : "border-white/25 opacity-70"}`}>
              <img src={cdn(src, 120)} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
            </button>
          ))}
        </div>
      )}
      <div className="absolute z-[3] inset-x-0 bottom-0 p-4 pr-16 text-white">
        <p className={`chip ${s.accent ? "text-[var(--fest-gold)]" : "text-white/70"}`}>{s.eyebrow}</p>
        <p className={`font-display uppercase leading-[.92] line-clamp-2 mt-1 ${s.title.length > 16 ? "text-[8vw]" : "text-[11vw]"}`}>{s.title}</p>
        {s.sub && <p className="text-xs text-white/80 mt-1.5">{s.sub}</p>}
        <div className="flex flex-wrap items-center gap-2 mt-3 [&>*]:!mt-0">
        {s.remind && <RemindMe drop={s.remind} />}
        <Link to={s.to} data-testid={`sale-cta-${s.id}`} className={`mt-3 ${s.remind ? "!bg-transparent !text-white border border-white/60" : ""} inline-flex items-center gap-1.5 bg-white text-black chip px-4 py-2.5 active:scale-95 transition-transform`}>{s.cta}<ArrowUpRight size={13} /></Link>
        </div>
      </div>
    </div>
  );
}

export const SaleSkeleton = () => (
  <div data-testid="sale-carousel-skeleton" aria-busy="true" className="fest-surface pt-3 pb-5">
    <div className="h-[3px] mx-4 mb-3 bg-white/15" />
    <div className="relative ml-[18px] w-[calc(100%-72px)] aspect-[4/5] shimmer">
      <div className="absolute left-5 right-5 bottom-6 space-y-3"><div className="h-4 w-24 bg-white/15" /><div className="h-9 w-4/5 bg-white/15" /><div className="h-4 w-1/2 bg-white/10" /><div className="h-11 w-36 bg-white/20 mt-4" /></div>
    </div>
  </div>
);

// Mobile hero: story-style posters (auto-advancing progress bars, swipe, hold to read), themed by the live festival.
export default function SaleCarousel({ data, fits }) {
  const { config } = useStore();
  const f = festOf(config);
  const ref = useRef(null);
  const [i, setI] = useState(0);
  const [prog, setProg] = useState(0);
  const [hold, setHold] = useState(false);
  const c = f.drop;
  const live = Boolean(config.campaign);
  const combo = config.combos?.[0];
  const slides = [
    { id: "sale", tag: f.festive ? "SALE" : "DROP", eyebrow: f.festive ? f.greet : "Small batches · 40 pieces", badge: live ? "Live now" : c ? "Coming soon" : "New drop", live,
      title: !f.festive && !live && c ? c.name : f.sale, sub: live && config.campaign.discount_percent ? `Extra ${config.campaign.discount_percent}% off, applied in your bag` : c ? "Get early access before it sells out" : "Fresh prints, never restocked",
      cta: live ? "Shop the sale" : c ? "Preview" : "Shop trending", to: c ? `/drops/${c.slug}` : "/shop?tag=trending", images: pics(data.trending, 3), fx: true, remind: !live && c?.slug ? c : null },
    fits.some((x) => x.image) && { id: "fits", tag: "FIT", eyebrow: "Top + sweatpants", badge: "Styled", title: "Full fits", sub: `${config.look_discount_percent || 10}% off when you take both`, cta: "Build your fit", to: "/fit-builder", images: fits.filter((x) => x.image).map((x) => x.image).slice(0, 3) },
    combo && { id: "combo", tag: "COMBO", eyebrow: "Auto-applied in bag", badge: "Deal", title: combo.title, sub: "Mix any designs, colours and sizes", cta: "Build my combo", to: combo.collection ? `/collections/${combo.collection}` : `/shop?category=${combo.category}`, images: pics(data.all.filter((p) => p.category === combo.category), 3) },
  ].filter((s) => s && s.images.length);
  slides.forEach((s) => { s.accent = f.festive; });
  const n = slides.length;

  const go = useCallback((k) => {
    const el = ref.current?.children[k];
    if (el) ref.current.scrollTo({ left: el.offsetLeft - (ref.current.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }, []);
  useEffect(() => {
    if (hold || n < 2) return;
    const t = setInterval(() => setProg((p) => p + 100 / STEP), 100);
    return () => clearInterval(t);
  }, [hold, n]);
  useEffect(() => { if (prog >= 1) { setProg(0); go((i + 1) % n); } }, [prog, i, n, go]);
  const onScroll = (e) => {
    const el = e.currentTarget, w = el.children[0]?.clientWidth || 1;
    const k = Math.round(el.scrollLeft / (w + 8));
    if (k !== i) { setI(k); setProg(0); }
  };

  if (!n) return <SaleSkeleton />;
  return (
    <section data-testid="sale-carousel" className="relative fest-surface pt-3 pb-5 select-none" aria-roledescription="carousel" aria-label={f.sale}>
      <h1 className="sr-only">{config.hero_title || "Beyond Trends."} {config.hero_subtitle || "Every Outfit Tells a Story."}</h1>
      <div className="flex gap-1 mx-4 mb-3" role="tablist">
        {slides.map((s, k) => (
          <button key={s.id} type="button" role="tab" aria-selected={k === i} aria-label={`Show ${s.title}`} data-testid={`sale-dot-${k}`} onClick={() => { setProg(0); go(k); }} className="flex-1 h-[19px] -my-2 relative">
            <span className="absolute inset-x-0 top-2 h-[3px] bg-current opacity-25" />
            <span className="absolute left-0 top-2 h-[3px] bg-current" style={{ width: `${k < i ? 100 : k === i ? Math.min(100, prog * 100) : 0}%` }} />
          </button>
        ))}
      </div>
      <div ref={ref} onScroll={onScroll} onPointerDown={() => setHold(true)} onPointerUp={() => setHold(false)} onPointerCancel={() => setHold(false)} onPointerLeave={() => setHold(false)}
        className="flex gap-2 overflow-x-auto snap-x snap-mandatory no-scrollbar overscroll-x-contain px-[18px] scroll-px-[18px]">
        {slides.map((s, k) => <Slide key={s.id} s={s} eager={k === 0} near={k === 1} active={k === i} />)}
      </div>
    </section>
  );
}
