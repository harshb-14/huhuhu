import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { MessageCircle, Heart, Star, Eye, Truck, Ruler, Flame, ShieldCheck, RotateCcw, Tag, BookOpen } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { toast } from "sonner";
import { pub, useCachedGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import { badgeText, cdn, colorStock, inr, off, stockOf } from "@/lib/format";
import { usePresence, useProof } from "@/lib/proof";
import { track } from "@/lib/analytics";
import ProductRail from "@/components/product/ProductRail";
import RecentlyViewed from "@/components/product/RecentlyViewed";
import SizeGuide from "@/components/product/SizeGuide";
import Reviews from "@/components/product/Reviews";
import Seo from "@/components/common/Seo";
import Breadcrumbs, { CATEGORY, crumbLd } from "@/components/common/Breadcrumbs";
import PaymentLogos from "@/components/common/PaymentLogos";
import SizeFinder from "@/components/product/SizeFinder";
import BoughtTogether from "@/components/product/BoughtTogether";
import NotifyMe from "@/components/product/NotifyMe";
import { Sparkles } from "lucide-react";
import { Link as RLink } from "react-router-dom";
import ErrorScreen from "@/components/common/ErrorScreen";
import { saleOf, festOf } from "@/lib/fest";
import SaleTimer from "@/components/common/SaleTimer";

function PincodeCheck() {
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState("");
  const check = (e) => {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pin)) return setMsg("Enter a valid 6-digit pincode");
    // No made-up dates: each piece is printed to order, so the real courier date arrives in the tracking link.
    setMsg("We deliver across India. Free shipping above ₹999, and you get a tracking link by email as soon as it ships.");
  };
  return (
    <form onSubmit={check} className="mt-6">
      <p className="chip text-zinc-600 mb-2 flex items-center gap-2"><Truck size={12} />Check delivery</p>
      <div className="flex">
        <input data-testid="pincode-input" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} maxLength={6} placeholder="Enter pincode" className="field" />
        <button data-testid="pincode-check-btn" className="btn-dark px-5 text-xs">Check</button>
      </div>
      {msg && <p data-testid="pincode-result" className="text-xs text-zinc-700 mt-2">{msg}</p>}
    </form>
  );
}

function Offers() {
  const [cs, setCs] = useState([]);
  useEffect(() => { pub.get("/coupons/public").then((r) => setCs(r.data)).catch(() => {}); }, []);
  return (
    <div className="mt-6 border-2 border-dashed border-zinc-300 p-4 space-y-2">
      <p className="chip text-[var(--brand)] flex items-center gap-2"><Tag size={12} />Offers for you</p>
      {cs.map((c) => (
        <button key={c.code} onClick={() => { navigator.clipboard?.writeText(c.code); toast(`${c.code} copied`); }} className="flex w-full justify-between text-sm text-zinc-700 hover:text-black">
          <span>{c.description}</span><span className="font-mono font-bold">{c.code}</span>
        </button>
      ))}
    </div>
  );
}

// Google review stars: only real shopper ratings (refresh_rating ignores samples), plus the newest reviews shown on the page.
function productLd(p, reviews = []) {
  const url = window.location.origin + window.location.pathname;
  const inStock = Object.values(p.stock || {}).some((n) => n > 0);
  return { "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.id, url, image: p.images, description: p.story || p.description, brand: { "@type": "Brand", name: "HuHuHu" },
    ...(p.reviews_count > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviews_count, bestRating: 5, worstRating: 1 },
      review: reviews.map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name || "HuHuHu shopper" }, datePublished: String(r.created_at || "").slice(0, 10),
        reviewBody: r.text, reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 } })),
    }),
    offers: { "@type": "Offer", priceCurrency: "INR", price: p.price, url, itemCondition: "https://schema.org/NewCondition",
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", seller: { "@type": "Organization", name: "HuHuHu" } } };
}

const clip = (t, n = 158) => (t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n)).replace(/[,.;:\s]+$/, "") + "…");

export default function Product() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { addToCart, toggleWish, inWish, trackView, config } = useStore();
  const cols = useCachedGet("/collections", null, []);
  const [data, setData] = useState(null);
  const [img, setImg] = useState(0);
  useEffect(() => { if (data) track("view_item", { product_id: data.product.id, value: data.product.price, item_name: data.product.name }); }, [data?.product.id]); // eslint-disable-line
  const [color, setColor] = useState(null);
  const [size, setSize] = useState(null);
  const [wait, setWait] = useState(null);
  const [sticky, setSticky] = useState(false);
  const [err, setErr] = useState(false);
  usePresence(data?.product.id);
  const proof = useProof(data ? `/proof/product/${data.product.id}` : null);

  useEffect(() => {
    setData(null); setImg(0); setSize(null);
    pub.get(`/products/${slug}`).then((r) => { setData(r.data); trackView(r.data.product); setColor(r.data.product.colors.find((c) => colorStock(r.data.product, c.name))?.name || r.data.product.colors[0].name); }).catch(() => setErr(true));
  }, [slug]); // eslint-disable-line
  useEffect(() => { const f = () => setSticky(window.scrollY > 700); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);

  if (err) return <ErrorScreen kind="product" />;
  if (!data) return <div className="max-w-[1400px] mx-auto p-8 grid md:grid-cols-2 gap-10"><div className="aspect-[4/5] bg-zinc-100 animate-pulse" /><div className="h-96 bg-zinc-100 animate-pulse" /></div>;
  const { product: p, related } = data;
  const pct = off(p.price, p.mrp);
  const deal = saleOf(p, config);
  const colorImg = p.colors.find((c) => c.name === color)?.image;
  const base = colorImg ? [colorImg, ...p.images.filter((x) => x !== colorImg)] : p.images;
  const gallery = [...base, ...(p.boys || []), ...(p.girls || [])];
  const left = size ? stockOf(p, color, size) : 0;
  const combo = config.combos?.find((c) => c.category === p.category);

  const add = (buy) => {
    if (!size) {
      // Friendly, not an error: bring the size row into view and give it a little shake.
      const el = document.getElementById("sizes");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.classList.remove("shake"); void el?.offsetWidth; el?.classList.add("shake");
      toast("Pick your size to continue", { description: "Not sure? Tap Find my size." });
      return;
    }
    addToCart(p, color, size, 1, !buy);
    if (buy) nav("/checkout");
  };

  const story = cols.find((c) => p.collections?.includes(c.slug));
  const crumbs = [{ label: "Home", to: "/" }, { label: CATEGORY[p.category] || "Shop", to: `/shop?category=${p.category}` }, ...(story ? [{ label: story.title, to: `/collections/${story.slug}` }] : []), { label: p.name }];
  return (
    <div data-testid="product-page">
      <Seo type="product" title={`${p.name} | Buy Online India`} description={clip(`${p.story} ${inr(p.price)} with free shipping above ₹999 and tension-free exchange.`)} image={p.images[0]} jsonLd={[productLd(p, data.reviews_ld), crumbLd(crumbs)]} />
      <Breadcrumbs items={crumbs} className="max-w-[1400px] mx-auto px-4 md:px-8 pt-4" />
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-6 md:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        <div className="lg:col-span-7 min-w-0 flex flex-col-reverse md:flex-row gap-3">
          <div className="flex md:flex-col gap-2 overflow-x-auto no-scrollbar">
            {gallery.map((src, i) => (
              <button key={src} data-testid={`gallery-thumb-${i}`} aria-label={`Show photo ${i + 1}`} aria-current={img === i} onClick={() => setImg(i)} className={`h-24 w-20 shrink-0 overflow-hidden border-2 ${img === i ? "border-zinc-900" : "border-transparent opacity-60"}`}>
                <img src={cdn(src, 160)} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
            {p.video && <button data-testid="gallery-video-thumb" onClick={() => setImg(gallery.length)} className={`h-24 w-20 shrink-0 grid place-items-center bg-zinc-900 text-white chip border-2 ${img === gallery.length ? "border-[var(--brand)]" : "border-transparent"}`}>▶ Video</button>}
          </div>
          <div className="flex-1 relative aspect-[4/5] overflow-hidden bg-zinc-100">
            {img === gallery.length && p.video
              ? <video data-testid="product-video" src={p.video} autoPlay muted loop playsInline controls className="h-full w-full object-cover" />
              : <img data-testid="product-main-image" src={cdn(gallery[img] || gallery[0], 1000)} alt={`${p.name}, photo ${img + 1}`} fetchPriority="high" draggable="false" className="h-full w-full object-cover" />}
            {badgeText(p) && <span className="absolute top-4 left-4 chip bg-[var(--brand)] text-white px-3 py-1.5">{badgeText(p)}</span>}
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 lg:sticky lg:top-24 self-start">
          <p className="chip text-zinc-500 capitalize">{{ tees: "Oversized T-Shirt", hoodies: "Heavyweight Hoodie", sweatpants: "Relaxed Sweatpants" }[p.category] || p.category}</p>
          <h1 data-testid="product-name" className="font-display text-[34px] sm:text-4xl md:text-5xl uppercase leading-[.95] mt-2 break-words">{p.name}</h1>
          <div className="flex items-center gap-3 mt-3 text-sm">
            {p.reviews_count > 0 && <><span className="flex items-center gap-1 bg-zinc-900 text-white px-2 py-0.5 font-bold"><Star size={12} className="fill-amber-400 text-amber-400" />{p.rating}</span>
            <span className="text-zinc-600">{p.reviews_count.toLocaleString("en-IN")} reviews</span></>}
            {proof?.sold_total >= 25 && <span data-testid="product-sold" className="text-zinc-600 border-l border-zinc-300 pl-3">{proof.sold_total.toLocaleString("en-IN")} sold</span>}
          </div>
          <div className="flex items-baseline gap-3 mt-5">
            {deal ? <>
              <span data-testid="product-price" className="font-mono text-3xl font-bold text-[var(--plate)]">{inr(deal.sale)}</span>
              <span data-testid="product-was-price" className="font-mono text-zinc-500 line-through">{inr(deal.was)}</span>
              <span className="font-extrabold text-[var(--plate)]">{deal.pct}% OFF</span>
            </> : <>
              <span data-testid="product-price" className="font-mono text-3xl font-bold">{inr(p.price)}</span>
              {pct > 0 && <><span className="font-mono text-zinc-500 line-through">MRP {inr(p.mrp)}</span><span className="font-extrabold text-[var(--brand)]">{pct}% OFF</span></>}
            </>}
          </div>
          {deal && <p data-testid="product-sale-tag" className="inline-block chip bg-[var(--plate)] text-white px-2.5 py-1.5 mt-2">{deal.campaign.name} · {deal.campaign.discount_percent}% off · applied in bag, combo offers priced separately</p>}
          {deal && <div><SaleTimer to={deal.campaign.ends_at} label={festOf(config).sale} testid="product-sale-timer" /></div>}
          <p className="text-xs text-zinc-500 mt-1">Inclusive of all taxes · GST invoice included</p>

          <div className="mt-5 flex flex-col gap-1.5 text-sm text-zinc-700">
            {proof?.viewing - 1 > 5 && <p data-testid="product-viewing" className="flex items-center gap-2"><Eye size={14} className="text-[var(--brand)]" /><b>{proof.viewing - 1} other {proof.viewing === 2 ? "person is" : "people are"}</b> viewing this right now</p>}
            {proof?.bought_24h >= 3 && <p data-testid="product-bought-today" className="flex items-center gap-2"><Flame size={14} className="text-amber-500" />Bought <b>{proof.bought_24h} {proof.bought_24h === 1 ? "time" : "times"}</b> in the last 24 hours</p>}
          </div>

          <div className="mt-6">
            <p className="chip text-zinc-700 mb-2">Colour: <span className="text-black">{color}</span></p>
            <div className="flex gap-2">
              {p.colors.map((c) => (
                <button key={c.name} data-testid={`color-option-${c.name}`} title={c.name} aria-label={colorStock(p, c.name) ? c.name : `${c.name}, sold out`} onClick={() => { setColor(c.name); setSize(null); setWait(null); setImg(0); }}
                  className={`h-10 w-10 rounded-full border ${color === c.name ? "ring-2 ring-offset-2 ring-zinc-900" : "border-zinc-300"} ${colorStock(p, c.name) ? "" : "opacity-40"}`} style={{ background: c.hex }} />
              ))}
            </div>
          </div>

          <div id="sizes" className="mt-6">
            <div className="flex justify-between items-center mb-2">
              <p className="chip text-zinc-700">Size {size && <span className="text-black">· {size}</span>}</p>
              <div className="flex items-center gap-4"><SizeFinder sizes={p.sizes.filter((s) => stockOf(p, color, s))} onPick={setSize} />
              <SizeGuide category={p.category} trigger={<button data-testid="size-guide-btn" className="chip text-zinc-600 hover:text-black flex items-center gap-1 py-2 underline"><Ruler size={12} />Size guide</button>} /></div>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {p.sizes.map((s) => {
                const st = stockOf(p, color, s);
                return (
                  <button key={s} data-testid={`size-option-${s}`} aria-label={st ? `Size ${s}` : `Size ${s} sold out, get notified`} onClick={() => (st ? (setSize(s), setWait(null)) : (setWait(s), setSize(null)))}
                    className={`relative h-12 border font-bold transition-colors ${!st ? "text-zinc-400 line-through border-dashed border-zinc-300" : ""} ${size === s ? "bg-zinc-900 text-white border-zinc-900" : wait === s ? "border-zinc-900" : "border-zinc-300 hover:border-zinc-900"}`}>
                    {s}{st > 0 && st <= 5 && <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-[var(--brand)] text-white text-[9px] font-bold px-1 whitespace-nowrap">{st} left</span>}
                  </button>
                );
              })}
            </div>
            {wait && <NotifyMe product={p} color={color} size={wait} />}
            {size && left <= 5 && <p className="text-xs text-[var(--brand)] font-bold mt-2">Hurry, only {left} left in {color} / {size}.</p>}
          </div>

          <div className="flex gap-2 mt-6">
            <button data-testid="add-to-cart-button" onClick={() => add(false)} className="btn-ghost flex-1 h-14 text-sm">Add to bag</button>
            <button data-testid="buy-now-button" onClick={() => add(true)} className="btn-red flex-1 h-14 text-sm">Buy now</button>
            <button data-testid="product-wishlist-btn" aria-label="Wishlist" onClick={() => toggleWish(p)} className="h-14 w-14 border border-zinc-300 grid place-items-center hover:border-zinc-900">
              <Heart size={18} className={inWish(p.id) ? "fill-[var(--brand)] text-[var(--brand)]" : ""} />
            </button>
          </div>
          <a data-testid="product-ask-gang" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Bro, should I cop this? ${p.name} · ${inr(p.price)}\n${window.location.origin}/product/${p.slug}`)}`}
            className="mt-3 inline-flex items-center gap-2 py-2 text-xs font-bold uppercase tracking-wider text-zinc-600 hover:text-[var(--brand)] transition-colors"><MessageCircle size={14} />Not sure? Ask your gang on WhatsApp</a>
          {combo && (
            <RLink to={`/shop?category=${p.category}`} data-testid="product-combo-banner" className="mt-4 flex items-center gap-3 bg-[var(--brand)] text-white px-4 py-3 text-sm hover:bg-[var(--brand-dark)] transition-colors">
              <Sparkles size={16} className="shrink-0 wiggle" /><span><b>{combo.title}</b> · mix any designs, auto-applied in your bag</span>
            </RLink>
          )}
          <PaymentLogos size="sm" className="mt-4" />
          <div className="grid grid-cols-3 gap-2 mt-4 text-center">
            {[[ShieldCheck, "100% secure payment"], [RotateCcw, "Tension-free exchange"], [Truck, "Made fresh, tracked"]].map(([I, t]) => (
              <div key={t} className="border border-zinc-200 py-3"><I size={16} className="mx-auto text-zinc-700" /><p className="text-[11px] text-zinc-600 mt-1.5">{t}</p></div>
            ))}
          </div>
          {p.story && (
            <div data-testid="product-story" className="mt-6 bg-zinc-950 text-white p-5">
              <p className="chip text-[var(--brand)] flex items-center gap-2"><BookOpen size={12} />The story behind it</p>
              <p className="mt-2 leading-relaxed text-sm text-white/90">{p.story}</p>
            </div>
          )}
          <BoughtTogether product={p} />
          <Offers />
          <PincodeCheck />
          <h2 className="sr-only">Product details</h2>
          <Accordion type="single" collapsible defaultValue="d" className="mt-6">
            <AccordionItem value="d"><AccordionTrigger className="font-bold uppercase text-sm tracking-wide">Fabric & fit</AccordionTrigger><AccordionContent className="text-zinc-600 leading-relaxed">{p.description}</AccordionContent></AccordionItem>
            <AccordionItem value="c"><AccordionTrigger className="font-bold uppercase text-sm tracking-wide">Wash care</AccordionTrigger><AccordionContent className="text-zinc-600">Machine wash cold, inside out. Don't iron directly on the print. Dry in shade.</AccordionContent></AccordionItem>
            <AccordionItem value="s"><AccordionTrigger className="font-bold uppercase text-sm tracking-wide">Shipping & returns</AccordionTrigger><AccordionContent className="text-zinc-600">Every piece is printed fresh for you, then shipped with a tracking link by email. Free shipping over ₹999. Tension-free exchange within 7 days.</AccordionContent></AccordionItem>
          </Accordion>
        </div>
      </div>
      <Reviews product={p} />
      <RecentlyViewed exclude={p.id} testid="pdp-recent-rail" />
      {related.length > 0 && <ProductRail testid="related-rail" eyebrow="Same energy" title="You'll also love" items={related} />}
      <div className={`fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t-2 border-zinc-900 pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ${sticky ? "translate-y-0" : "translate-y-full"}`}>
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-3 flex items-center gap-4">
          <img src={cdn(gallery[0], 100)} alt="" className="h-12 w-10 object-cover hidden sm:block" />
          <div className="flex-1 min-w-0"><p className="font-bold text-sm truncate">{p.name}</p><p className="font-mono text-sm">{deal && <span className="line-through text-zinc-500 mr-1.5">{inr(deal.was)}</span>}{inr(deal ? deal.sale : p.price)} · {color}{size ? ` / ${size}` : ""}</p></div>
          <button data-testid="sticky-add-to-cart" onClick={() => add(false)} className="btn-red h-12 px-6 text-xs">Add to bag</button>
        </div>
      </div>
    </div>
  );
}
