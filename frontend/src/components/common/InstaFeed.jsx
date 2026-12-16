import { useEffect, useState } from "react";
import { Instagram, ShoppingBag } from "lucide-react";
import { pub } from "@/lib/api";
import { cdn } from "@/lib/format";
import Reveal from "./Reveal";
import InstaShopSheet from "./InstaShopSheet";

// Shoppable Instagram feed curated in admin: every post links straight to the products in it.
export default function InstaFeed() {
  const [posts, setPosts] = useState([]);
  const [open, setOpen] = useState(null);
  useEffect(() => { pub.get("/ugc").then((r) => setPosts(r.data)).catch(() => {}); }, []);
  if (!posts.length) return null;
  return (
    <section data-testid="insta-feed" className="max-w-[1400px] mx-auto px-4 md:px-8 py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div><p className="chip text-[var(--brand)] mb-2">Real fits, real stories</p><h2 className="font-display text-4xl md:text-5xl uppercase leading-none">#HuHuHuGang</h2></div>
        <p className="text-zinc-600 max-w-sm text-sm">Tap any post to shop the exact pieces. Tag us on Instagram to get featured.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {posts.slice(0, 8).map((p, i) => (
          <Reveal key={p.id} delay={(i % 4) * 80} className={i % 2 ? "md:mt-10" : ""}>
            <article data-testid={`insta-post-${i}`} className={`group relative overflow-hidden bg-zinc-100 ${p.products.length ? "cursor-pointer" : ""}`}
              onClick={() => p.products.length && setOpen(p)} role={p.products.length ? "button" : undefined} tabIndex={p.products.length ? 0 : undefined}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && p.products.length && (e.preventDefault(), setOpen(p))}
              aria-label={p.products.length ? `Shop ${p.handle}'s post, ${p.products.length} pieces` : undefined}>
              <img src={cdn(p.image, 600)} alt={p.caption || `Post by ${p.handle}`} loading="lazy" className="aspect-[3/4] w-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-x-0 top-0 p-3 flex justify-between items-center">
                {p.post_url
                  ? <a href={p.post_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="chip bg-white px-2 py-1 flex items-center gap-1 hover:text-[var(--brand)]"><Instagram size={12} />{p.handle}</a>
                  : <span className="chip bg-white px-2 py-1 flex items-center gap-1"><Instagram size={12} />{p.handle}</span>}
              </div>
              {p.products.length > 0 && (
                <div className="absolute inset-x-0 bottom-0 p-3 flex items-center gap-2">
                  <span data-testid={`insta-shop-btn-${i}`} className="chip bg-white text-black px-3 py-2 flex items-center gap-1.5 shadow-sm group-hover:bg-[var(--brand)] group-hover:text-white transition-colors">
                    <ShoppingBag size={12} />Shop {p.products.length === 1 ? "this piece" : `${p.products.length} pieces`}
                  </span>
                  <span className="hidden sm:flex -space-x-2">{p.products.slice(0, 3).map((x) => <img key={x.slug} src={cdn(x.images[0], 80)} alt="" className="h-8 w-8 rounded-full object-cover border-2 border-white" />)}</span>
                </div>
              )}
            </article>
          </Reveal>
        ))}
      </div>
      <InstaShopSheet post={open} onClose={() => setOpen(null)} />
    </section>
  );
}
