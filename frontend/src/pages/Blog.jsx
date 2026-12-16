import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { pub } from "@/lib/api";
import { cdn } from "@/lib/format";
import Seo from "@/components/common/Seo";

export const PostCard = ({ p, big }) => (
  <Link to={`/blog/${p.slug}`} data-testid={`post-card-${p.slug}`} className={`group block ${big ? "md:col-span-2" : ""}`}>
    <div className={`overflow-hidden bg-zinc-100 ${big ? "aspect-[16/9]" : "aspect-[4/3]"}`}>
      {p.cover && <img src={cdn(p.cover, 900)} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />}
    </div>
    <p className="chip text-[var(--brand)] mt-4">{(p.tags || []).slice(0, 2).join(" · ")}</p>
    <h2 className={`font-bold mt-1 leading-snug group-hover:underline ${big ? "text-xl md:text-2xl" : "text-lg"}`}>{p.title}</h2>
    <p className="text-sm text-zinc-600 mt-2 line-clamp-2">{p.excerpt}</p>
  </Link>
);

export default function Blog() {
  const [sp, setSp] = useSearchParams();
  const tag = sp.get("tag") || "";
  const [d, setD] = useState(null);
  useEffect(() => { pub.get("/blog", { params: { tag, limit: 30 } }).then((r) => setD(r.data)).catch(() => setD({ items: [], tags: [] })); }, [tag]);
  return (
    <div data-testid="blog-page" className="max-w-[1200px] mx-auto px-4 md:px-8 py-12 md:py-16">
      <Seo title="Journal: style guides, size help & stories" description="Oversized fit guides, styling ideas, fabric care and the stories behind HuHuHu's original Indian streetwear designs." />
      <p className="chip text-zinc-500">The HuHuHu journal</p>
      <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase mt-2">Style it. Size it. Own it.</h1>
      {d && d.tags.length > 0 && (
        <div className="flex gap-2 mt-8 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
          {["", ...d.tags].map((t) => (
            <button key={t || "all"} data-testid={`blog-tag-${t || "all"}`} onClick={() => setSp(t ? { tag: t } : {})}
              className={`chip shrink-0 px-3 py-2 border transition-colors ${tag === t ? "bg-black text-white border-black" : "border-zinc-300 hover:border-black"}`}>{t || "All"}</button>
          ))}
        </div>
      )}
      {!d && <div className="grid md:grid-cols-3 gap-8 mt-10">{[0, 1, 2].map((i) => <div key={i} className="aspect-[4/3] bg-zinc-100 animate-pulse" />)}</div>}
      {d && (d.items.length ? (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-12 mt-10">{d.items.map((p, i) => <PostCard key={p.slug} p={p} big={i === 0 && !tag} />)}</div>
      ) : <p data-testid="blog-empty" className="text-zinc-500 mt-10">No posts yet. Check back soon.</p>)}
    </div>
  );
}
