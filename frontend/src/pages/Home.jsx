import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import FullFits from "@/components/product/FullFits";
import FitOfWeek from "@/components/product/FitOfWeek";
import { Link } from "react-router-dom";
import { ArrowUpRight, Eye, Mail } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cachedGet, peek } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cdn, inr } from "@/lib/format";
import Countdown from "@/components/common/Countdown";
import TrustStrip from "@/components/common/TrustStrip";
import { useJoinList } from "@/lib/useJoinList";
import CopyCode, { AppliedNote } from "@/components/common/CopyCode";
import Seo from "@/components/common/Seo";
import ProductRail from "@/components/product/ProductRail";
import RecentlyViewed from "@/components/product/RecentlyViewed";
import Reveal from "@/components/common/Reveal";
import InstaFeed from "@/components/common/InstaFeed";
import CampaignBanner from "@/components/common/CampaignBanner";
import { useProof } from "@/lib/proof";
import SaleCarousel, { SaleSkeleton } from "@/components/common/SaleCarousel";
import FestFx from "@/components/common/FestFx";
import { festOf } from "@/lib/fest";

const mq = () => window.matchMedia("(max-width: 767px)").matches;
function useMobile() {
  const [m, setM] = useState(mq);
  useEffect(() => { const q = window.matchMedia("(max-width: 767px)"); const f = () => setM(q.matches); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, []);
  return m;
}

function Hero({ star }) {
  const { config } = useStore();
  const proof = useProof("/proof/site");
  const f = festOf(config);
  const dk = f.festive && f.dark;
  const muted = dk ? "opacity-75" : "text-zinc-600";
  const accent = dk ? "text-[var(--fest-gold)]" : "text-[var(--plate)]";
  return (
    <section data-testid="home-hero" data-fest-hero={f.key} className={`relative overflow-hidden border-b-2 border-zinc-900 ${f.festive ? "fest-surface" : ""}`}>
      {f.festive && <div className="absolute inset-0 fest-pattern opacity-60" aria-hidden="true" />}
      <FestFx count={16} />
      <div className="relative z-[2] max-w-[1400px] mx-auto px-4 md:px-8 grid lg:grid-cols-12 gap-10 py-10 md:py-16">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className={`chip ${accent} flex items-center gap-2 rise`}>
            <span className="h-2 w-2 rounded-full bg-current live-dot" />{f.festive ? [f.greet, config.theme?.badge || f.sale].filter((x, n, a) => x && !(n && a[0].toLowerCase().includes(x.toLowerCase().replace(/ (drop|sale)$/, "")))).join(" · ") : config.theme?.badge || "New drop is live"}{proof?.orders_week >= 25 ? ` · ${proof.orders_week} ordered this week` : ""}
          </p>
          <h1 className="font-display uppercase leading-[.88] mt-5 text-[15vw] sm:text-8xl lg:text-[7.6rem] rise" style={{ animationDelay: ".06s" }}>
            {config.hero_title || "Beyond Trends."}
          </h1>
          <p className={`font-display uppercase text-3xl md:text-5xl leading-none mt-3 ${accent} rise`} style={{ animationDelay: ".12s" }}>{config.hero_subtitle || "Every Outfit Tells a Story."}</p>
          <p className={`${muted} max-w-md mt-6 rise`} style={{ animationDelay: ".18s" }}>Heavyweight hoodies, oversized tees and relaxed sweatpants printed with the memes, moments and inside jokes your group chat lives on. Designed in India.</p>
          <div className="flex flex-wrap gap-3 mt-8 rise" style={{ animationDelay: ".24s" }}>
            <Link to="/shop?tag=trending" data-testid="hero-shop-btn" className="btn-red h-14 px-8 flex items-center gap-2 text-sm">Shop trending <ArrowUpRight size={18} /></Link>
            <Link to="/collections" data-testid="hero-stories-btn" className={`btn-ghost h-14 px-8 flex items-center text-sm ${dk ? "!border-current !text-current !bg-transparent" : ""}`}>Explore stories</Link>
          </div>
          <div className={`flex flex-wrap items-center gap-x-6 gap-y-2 mt-6 text-xs ${muted} rise`} style={{ animationDelay: ".3s" }}>
            <span>Tension-free exchange</span><span>Secure UPI checkout</span><span>Free shipping ₹999+</span>
          </div>
          <div className="mt-8 rise" style={{ animationDelay: ".36s" }}><p className={`chip mb-2 ${dk ? "opacity-70" : "text-zinc-500"}`}>{config.campaign ? `${config.campaign.name} ends in` : config.upcoming ? `${config.upcoming.name} starts in` : "Next drop in"}</p><Countdown dark={dk} to={config.campaign?.ends_at || config.upcoming?.starts_at} /></div>
        </div>
        <div className="lg:col-span-5 relative rise" style={{ animationDelay: ".12s" }}>
          <div className="relative aspect-[4/5] overflow-hidden box">
            {(config.hero_image || star?.images?.[0]) ? <img src={cdn(config.hero_image || star.images[0], 900)} alt="HuHuHu printed hoodie" fetchPriority="high" width="900" height="1125" className="h-full w-full object-cover" /> : <div aria-hidden="true" className="h-full w-full bg-zinc-100 shimmer" />}
            {proof?.shopping_now >= 20 && <span data-testid="hero-shopping-now" className="absolute top-4 left-4 chip bg-white px-3 py-2 flex items-center gap-2"><Eye size={12} className="text-[var(--brand)]" />{proof.shopping_now} people shopping now</span>}
            {star && (
              <Link to={`/product/${star.slug}`} data-testid="hero-product-pill" className="absolute bottom-4 left-4 right-4 text-black bg-white/95 backdrop-blur border-2 border-zinc-900 p-3 flex items-center gap-3">
                <img src={cdn(star.images[0], 120)} alt="" className="h-14 w-12 object-cover" />
                <div className="flex-1 min-w-0"><p className="chip text-[var(--brand)]">Trending now</p><p className="font-bold text-sm truncate">{star.name}</p></div>
                <span className="font-mono font-bold">{inr(star.price)}</span>
              </Link>
            )}
          </div>
          <span className="absolute -top-4 -right-2 bg-[var(--plate)] text-white font-marker text-lg px-4 py-2 rotate-6 shadow-lg">huhuhu!</span>
        </div>
      </div>
    </section>
  );
}

function MemeStrip() {
  const { config } = useStore();
  const MEMES = config.content.site.marquee;
  if (!MEMES.length) return null;
  return (
    <div className="fest-skin bg-zinc-950 text-white overflow-hidden py-4 my-6" aria-hidden>
      <div className="marquee marquee-fast flex gap-10 whitespace-nowrap">
        {[...MEMES, ...MEMES].map((m, i) => <span key={i} className="font-display text-3xl md:text-4xl uppercase flex items-center gap-10">{m}<span className="text-[var(--fest-gold)]">✦</span></span>)}
      </div>
    </div>
  );
}

function Stories({ cols }) {
  const lgCols = [0, 3].includes(cols.length % 4) && cols.length % 5 ? 4 : 5;
  const wide = cols.length % lgCols === lgCols - 1;
  return (
    <section data-testid="stories-section" className="max-w-[1400px] mx-auto px-4 md:px-8 py-14">
      <div className="flex items-end justify-between gap-4 mb-8">
        <div><p className="chip text-[var(--brand)] mb-2">Shop by story</p><h2 className="font-display text-4xl md:text-5xl uppercase leading-none">Which story is yours?</h2></div>
        <Link to="/collections" className="chip flex items-center gap-1 shrink-0">All stories <ArrowUpRight size={12} /></Link>
      </div>
      <div className={`grid grid-cols-2 gap-3 ${lgCols === 4 ? "lg:grid-cols-4" : "lg:grid-cols-5"}`}>
        {cols.map((c, i) => (
          <Link key={c.slug} to={`/collections/${c.slug}`} data-testid={`story-${c.slug}`} className={`group relative overflow-hidden ${i === 0 ? (cols.length % 2 ? "col-span-2" : "") + (wide ? " lg:col-span-2" : " lg:col-span-1") : ""}`}>
            <img src={cdn(c.image, 600)} alt={c.title} loading="lazy" className={`${i === 0 && cols.length % 2 ? "aspect-[3/2]" : "aspect-[3/4]"} ${i === 0 && wide ? "lg:aspect-[3/2]" : "lg:aspect-[3/4]"} w-full object-cover transition-transform duration-700 group-hover:scale-105`} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
            <div className="absolute bottom-0 p-4 text-white">
              <p className="font-display text-2xl md:text-3xl uppercase leading-none">{c.title}</p>
              <p className="text-xs text-white/80 mt-2 line-clamp-2">{c.story}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Categories() {
  const { config } = useStore();
  const tiles = config.content.site.tiles || [];
  if (!tiles.length) return null;
  return (
    <section className={`max-w-[1400px] mx-auto px-4 md:px-8 py-6 grid gap-4 ${tiles.length % 3 === 0 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      {tiles.map((c) => (
        <Link key={c.title} to={c.to} data-testid={`category-${c.title.toLowerCase().replace(/\s+/g, "-")}`} className="group relative aspect-[16/10] overflow-hidden box">
          <img src={cdn(c.image, 900)} alt={c.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
          <div className="absolute bottom-0 p-6 md:p-8 text-white">
            <p className="chip text-white/80">{c.sub}</p>
            <p className={`font-display text-4xl sm:text-5xl uppercase leading-none mt-2 ${tiles.length % 3 === 0 ? "" : "md:text-6xl"}`}>{c.title}</p>
            <span className="chip mt-4 inline-flex items-center gap-1 bg-white text-black px-3 py-2 group-hover:bg-[var(--brand)] group-hover:text-white transition-colors">Shop now <ArrowUpRight size={12} /></span>
          </div>
        </Link>
      ))}
    </section>
  );
}

function Club() {
  const join = useJoinList("home");
  const [shown, setShown] = useState(false);
  const [email, setEmail] = useState("");
  return (
    <section className="max-w-[1400px] mx-auto px-4 md:px-8 py-8">
      <div className="bg-[var(--brand)] text-white p-8 md:p-14 grid md:grid-cols-2 gap-8 items-center">
        <div><p className="font-marker text-2xl">psst...</p><h2 className="font-display text-5xl md:text-6xl uppercase leading-[.9]">Get ₹100 off<br />your first story</h2></div>
        <form onSubmit={(e) => { e.preventDefault(); join(email).catch(() => {}).finally(() => setShown(true)); }} className="flex flex-col sm:flex-row gap-3">
          {shown ? <div data-testid="club-code" className="bg-white text-black px-6 py-4 w-full"><div className="flex items-center justify-between gap-3"><div><p className="chip text-zinc-500">Your code</p><p className="font-mono text-3xl font-bold select-all">WELCOME100</p></div><CopyCode code="WELCOME100" testid="club-copy-code" /></div><AppliedNote code="WELCOME100" testid="club-code-applied" className="mt-3 text-green-700" /></div> : (
            <>
              <label className="relative w-full sm:flex-1 min-w-0">
                <Mail size={18} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                <input required type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="club-email-input" aria-label="Email" placeholder="you@gmail.com" className="w-full h-14 pl-12 pr-4 bg-white text-black text-base border-2 border-white placeholder:text-zinc-400 outline-none focus:border-zinc-950 transition-colors" />
              </label>
              <button type="submit" data-testid="club-submit-btn" className="h-14 shrink-0 px-8 bg-zinc-950 text-white text-sm font-extrabold uppercase tracking-wider hover:bg-black active:scale-[.98] transition-transform">Unlock code</button>
            </>
          )}
        </form>
        <p className="text-xs text-white/90 md:col-start-2 -mt-4">You'll get drops and offers by email. Unsubscribe in one tap, any time.</p>
      </div>
    </section>
  );
}

function Faq({ items }) {
  if (!items.length) return null;
  return (
    <section data-testid="faq-section" className="max-w-3xl mx-auto px-4 md:px-8 py-14">
      <h2 className="font-display text-4xl uppercase text-center">Questions? Sorted.</h2>
      <Accordion type="single" collapsible className="mt-8">
        {items.map(({ q, a }, i) => (
          <AccordionItem key={q} value={String(i)}><AccordionTrigger className="font-bold text-left">{q}</AccordionTrigger><AccordionContent className="text-zinc-600">{a}</AccordionContent></AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

const faqLd = (items) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });

function Combos() {
  const { config } = useStore();
  if (!config.combos?.length) return null;
  return (
    <section data-testid="combos-section" className="max-w-[1400px] mx-auto md:px-8 py-8 md:py-10 flex md:grid md:grid-cols-2 gap-3 md:gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar px-4 scroll-px-4">
      {config.combos.map((c, i) => (
        <Reveal key={c.id} delay={i * 120} className="h-full shrink-0 w-[82%] sm:w-[60%] md:w-auto snap-start">
          <Link to={c.collection ? `/collections/${c.collection}` : `/shop?category=${c.category}`} data-testid={`combo-${c.id}`} className={`group h-full flex flex-col items-start relative overflow-hidden p-6 md:p-10 border-2 border-zinc-900 lift ${i % 2 ? "bg-zinc-950 text-white" : "bg-[var(--brand)] text-white"}`}>
            <p className="chip opacity-95">Combo deal · auto-applied in bag</p>
            <p className="font-display text-4xl md:text-6xl uppercase leading-none mt-3">{c.title}</p>
            <p className="mt-4 text-sm opacity-90 flex-1">Mix any designs, colours & sizes. Best prices picked automatically.</p>
            <span className="inline-flex items-center gap-2 mt-6 chip bg-white text-black px-4 py-2.5 group-hover:gap-3 transition-[gap]">Build my combo <ArrowUpRight size={14} /></span>
            <span aria-hidden="true" className="absolute -right-6 -bottom-8 font-display text-[10rem] leading-none opacity-10 select-none">{c.qty}×</span>
          </Link>
        </Reveal>
      ))}
    </section>
  );
}


function shape(all, cols) {
  const a = all || [];
  const has = (t) => a.filter((p) => p.tags.includes(t));
  return { all: a, trending: has("trending").slice(0, 10), memes: has("meme").slice(0, 10), fresh: has("new").slice(0, 8), cols: cols || [] };
}

export default function Home() {
  const { config, configReady } = useStore();
  const { hash } = useLocation();
  useEffect(() => {  // deep links like /#full-fits once lazy sections have rendered
    if (!hash) return;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 600);
    return () => clearTimeout(t);
  }, [hash]);
  const mobile = useMobile();
  const [fits, setFits] = useState(() => peek("/outfits") || []);
  const [data, setData] = useState(() => shape(peek("/products?limit=200&sort=popular"), peek("/collections")));
  useEffect(() => { if (mobile) cachedGet("/outfits").then(setFits).catch(() => {}); }, [mobile]);
  useEffect(() => {
    Promise.all([cachedGet("/products", { limit: 200, sort: "popular" }), cachedGet("/collections")]).then(([a, d]) => setData(shape(a, d))).catch(() => {});
  }, []);
  return (
    <div data-testid="home-page">
      <Seo description="HuHuHu: Beyond Trends. Every Outfit Tells a Story. Oversized printed t-shirts, heavyweight hoodies & baggy sweatpants with desi meme graphics for Gen Z India. Secure UPI checkout, free shipping above ₹999." jsonLd={faqLd(config.content.faqs)} />
      {mobile ? (data.all.length ? <SaleCarousel data={data} fits={fits} /> : <SaleSkeleton />) : <Hero star={data.trending[0]} />}
      {configReady ? <CampaignBanner /> : <div aria-hidden="true" className="min-h-[234px] md:min-h-[120px]" />}  {/* holds the banner's place on a first visit so the page below it doesn't jump */}
      <RecentlyViewed testid="home-recent-rail" />
      <ProductRail testid="trending-rail" eyebrow="What India is buying" title="Trending right now" items={data.trending} link="/shop?tag=trending" />
      <FullFits />
      <FitOfWeek />
      <Categories />
      <Combos />
      <MemeStrip />
      <Reveal><Stories cols={data.cols} /></Reveal>
      <Reveal><TrustStrip /></Reveal>
      <InstaFeed />
      <Reveal><Club /></Reveal>
      <Reveal><Faq items={config.content.faqs} /></Reveal>
    </div>
  );
}
