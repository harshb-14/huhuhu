import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import { pub } from "@/lib/api";
import { cdn } from "@/lib/format";
import ProductCard from "@/components/product/ProductCard";
import ErrorScreen from "@/components/common/ErrorScreen";
import Seo from "@/components/common/Seo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ecom, itemOf } from "@/lib/dl";
import { CardSk } from "@/components/common/Skeleton";

const TAGS = { launch: "First drop", trending: "Trending now", meme: "Viral meme drops", couple: "Couple sets", new: "New arrivals" };
const CATS = { hoodies: "Hoodies", tees: "Oversized Tees", sweatpants: "Sweatpants" };
const SIZES = ["S", "M", "L", "XL", "XXL"];
const PRICES = [[999, "Under ₹999"], [1499, "Under ₹1,499"], [2499, "Under ₹2,499"]];

function Chip({ active, onClick, children, testid }) {
  return <button data-testid={testid} onClick={onClick} className={`shrink-0 h-9 px-4 text-xs font-bold uppercase tracking-wide border transition-colors ${active ? "bg-zinc-900 text-white border-zinc-900" : "border-zinc-300 text-zinc-700 hover:border-zinc-900"}`}>{children}</button>;
}

function Banner({ col }) {
  return (
    <div className="relative overflow-hidden bg-zinc-950 text-white mb-8 grid md:grid-cols-2 md:h-[380px]">
      <div className="p-8 md:p-12 flex flex-col justify-center md:h-[380px]">
        <p className="chip text-[var(--fest-gold)]">The story</p>
        <h1 data-testid="shop-title" className="font-display text-4xl sm:text-5xl md:text-7xl uppercase leading-none mt-3">{col.title}</h1>
        <p className="text-white/80 mt-5 max-w-md leading-relaxed">{col.story}</p>
      </div>
      {col.image && <img src={cdn(col.image, 900)} alt={`${col.title} collection by HuHuHu`} className="h-56 md:h-[380px] w-full object-cover" />}
    </div>
  );
}

function StoryIntro({ col }) {
  if (!col.seo_intro && !col.guide) return null;
  return (
    <div className="-mt-2 mb-8 max-w-3xl text-sm md:text-base text-zinc-600 leading-relaxed">
      {col.seo_intro && <p data-testid="story-seo-intro">{col.seo_intro}</p>}
      {col.guide && <p className="mt-3"><Link to={`/blog/${col.guide.slug}`} data-testid="story-guide-link" className="font-bold text-[var(--brand)] underline underline-offset-4">Style guide: {col.guide.title} →</Link></p>}
    </div>
  );
}

export default function Shop() {
  const { slug } = useParams();
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const [col, setCol] = useState(null);
  const [gone, setGone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const f = { collection: slug, category: sp.get("category"), tag: sp.get("tag"), size: sp.get("size"), max_price: sp.get("max_price"), q: sp.get("q"), sort: sp.get("sort") || "featured" };
  const key = sp.toString() + slug + retry;
  useEffect(() => {
    setItems(null); setFailed(false);
    pub.get("/products", { params: Object.fromEntries(Object.entries(f).filter(([, v]) => v)) }).then((r) => setItems(r.data)).catch(() => { setItems([]); setFailed(true); });
  }, [key]); // eslint-disable-line
  useEffect(() => { if (items?.length) ecom("view_item_list", items.slice(0, 20).map((p, k) => itemOf(p, { list: col?.title || (f.q ? "Search results" : "Shop"), index: k + 1 }))); }, [items]); // eslint-disable-line
  useEffect(() => { setCol(null); setGone(false); if (slug) pub.get(`/collections/${slug}`).then((r) => { if (r.data.slug !== slug) return nav(`/collections/${r.data.slug}${window.location.search}`, { replace: true }); setCol(r.data); }).catch((e) => e.response?.status === 404 && setGone(true)); }, [slug, nav]);
  const set = (k, v) => { const n = new URLSearchParams(sp); v && n.get(k) !== String(v) ? n.set(k, v) : n.delete(k); setSp(n); };
  const title = col?.title || (f.q ? `"${f.q}"` : TAGS[f.tag] || CATS[f.category] || "Shop all");
  if (gone) return <ErrorScreen kind="story" />;
  return (
    <div data-testid="shop-page" className="max-w-[1400px] mx-auto px-4 md:px-8 py-10">
      <Seo title={`${title} | Printed Hoodies, Tees & Sweatpants`} description={col?.seo_intro || col?.story || `Shop ${title.toLowerCase()} at HuHuHu. Oversized printed t-shirts, hoodies and sweatpants for Gen Z India with secure UPI checkout and free shipping above ₹999.`} />
      {col ? <><Banner col={col} /><StoryIntro col={col} /></> : (<><p className="chip text-[var(--brand)]">HuHuHu / shop</p><h1 data-testid="shop-title" className="font-display text-5xl md:text-7xl uppercase leading-none mt-3">{title}</h1></>)}
      {/* Phones: one swipeable row per filter group so products show above the fold; desktop wraps. */}
      <div data-testid="shop-filters" className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-2 mt-6 pb-5 border-b border-zinc-200">
        {[Object.entries(CATS).map(([k, v]) => <Chip key={k} testid={`filter-category-${k}`} active={f.category === k} onClick={() => set("category", k)}>{v}</Chip>),
          Object.entries(TAGS).filter(([k]) => !["launch", "meme"].includes(k) || f.tag === k).map(([k, v]) => <Chip key={k} testid={`filter-tag-${k}`} active={f.tag === k} onClick={() => set("tag", k)}>{v}</Chip>),
          SIZES.map((s) => <Chip key={s} testid={`filter-size-${s}`} active={f.size === s} onClick={() => set("size", s)}>{s}</Chip>),
          PRICES.map(([v, l]) => <Chip key={v} testid={`filter-price-${v}`} active={f.max_price === String(v)} onClick={() => set("max_price", v)}>{l}</Chip>)]
          .reduce((rows, g, i) => { (rows[i >> 1] = rows[i >> 1] || []).push(g); return rows; }, []).map((row, r) => (
          <div key={r} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:contents">
            {row.map((g, i) => (
              <div key={i} className="flex shrink-0 gap-2 md:mx-0 md:shrink md:flex-wrap md:items-center md:px-0">
                {g}{(r * 2 + i) < 3 && <span className="hidden md:block w-px h-6 bg-zinc-200 mx-1" />}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between py-5 gap-4">
        <div className="flex items-center gap-3 text-sm text-zinc-600">
          <span data-testid="shop-count">{items ? items.length : "…"} styles</span>
          {sp.toString() && <button data-testid="clear-filters-btn" onClick={() => setSp({})} className="chip flex items-center gap-1 hover:text-black"><X size={12} />Clear</button>}
        </div>
        <Select value={f.sort} onValueChange={(v) => set("sort", v === "featured" ? null : v)}>
          <SelectTrigger data-testid="sort-select" aria-label="Sort" className="w-48 rounded-none border-zinc-300"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="featured">Most popular</SelectItem><SelectItem value="new">Newest</SelectItem>
            <SelectItem value="price_asc">Price: low to high</SelectItem><SelectItem value="price_desc">Price: high to low</SelectItem><SelectItem value="rating">Top rated</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {failed ? (
        <div data-testid="shop-load-error" className="py-20 text-center">
          <p className="font-marker text-2xl text-zinc-500">couldn't load the designs.</p>
          <button type="button" data-testid="shop-retry" onClick={() => setRetry((n) => n + 1)} className="btn-red h-11 px-6 text-xs mt-5">Try again</button>
        </div>
      ) : items && items.length === 0 && <p className="py-20 text-center font-marker text-2xl text-zinc-500">no styles here yet. new story loading...</p>}
      <div className="stagger grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 md:gap-x-5 gap-y-10">
        {(items || Array.from({ length: 8 })).map((p, i) => p ? <ProductCard key={p.id} p={p} eager={i < 4} /> : <CardSk key={i} i={i} />)}
      </div>
    </div>
  );
}
