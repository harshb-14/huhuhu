import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Markdown from "react-markdown";
import { pub } from "@/lib/api";
import { cdn } from "@/lib/format";
import Seo from "@/components/common/Seo";
import { PostCard } from "./Blog";
import ShopTheLook, { lookLd } from "@/components/blog/ShopTheLook";
import ErrorScreen from "@/components/common/ErrorScreen";

const fmt = (iso) => iso && new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
// Only same-site links stay in the tab; markdown images and raw HTML are not rendered.
const A = ({ href = "", children }) => href.startsWith("/") ? <Link to={href} className="text-[var(--brand)] underline">{children}</Link> : <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-[var(--brand)] underline">{children}</a>;

export default function BlogPost() {
  const { slug } = useParams();
  const [p, setP] = useState(null);
  useEffect(() => { setP(null); pub.get(`/blog/${slug}`).then((r) => setP(r.data)).catch(() => setP(false)); window.scrollTo(0, 0); }, [slug]);
  if (p === null) return <div className="max-w-3xl mx-auto px-4 py-16"><div className="h-10 w-2/3 bg-zinc-100 animate-pulse" /><div className="aspect-video bg-zinc-100 mt-8 animate-pulse" /></div>;
  if (p === false) return <div data-testid="post-not-found"><ErrorScreen kind="post" /></div>;
  const ld = { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.excerpt, image: p.cover || undefined, datePublished: p.published_at, dateModified: p.updated_at, author: { "@type": "Organization", name: p.author }, publisher: { "@type": "Organization", name: "HuHuHu" } };
  return (
    <article data-testid="blog-post" className="max-w-3xl mx-auto px-4 md:px-8 py-10 md:py-16">
      <Seo type="article" title={p.seo_title || p.title} description={p.seo_description || p.excerpt} image={p.cover} jsonLd={p.shop?.length ? [ld, lookLd(p.shop, window.location.origin)] : ld} />
      <Link to="/blog" className="chip inline-block py-2 text-zinc-500 hover:text-black">← Journal</Link>
      <h1 data-testid="post-title" className="font-display text-4xl sm:text-5xl uppercase leading-[0.95] mt-4 break-words">{p.title}</h1>
      <p className="text-sm text-zinc-500 mt-4">{p.author} · {fmt(p.published_at)}</p>
      {p.cover && <img src={cdn(p.cover, 1200)} alt="" className="w-full aspect-[16/9] object-cover mt-8" />}
      <div data-testid="post-body" className="prose-huhu mt-10">
        <Markdown skipHtml disallowedElements={["img"]} components={{ a: A }}>{p.body}</Markdown>
      </div>
      {p.story && <p className="mt-10"><Link to={`/collections/${p.story.slug}`} data-testid="post-story-link" className="font-bold text-[var(--brand)] underline underline-offset-4">Shop the {p.story.title} story →</Link></p>}
      <ShopTheLook items={p.shop} title={p.title} />
      <div className="mt-12 border-2 border-zinc-900 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <p className="font-display text-2xl uppercase">Found your fit?</p>
        <Link to="/shop" data-testid="post-shop-cta" className="btn-red h-12 px-8 inline-flex items-center justify-center text-xs">Shop the drop</Link>
      </div>
      {p.related?.length > 0 && <section className="mt-16"><p className="chip text-zinc-500 mb-6">Keep reading</p><div className="grid sm:grid-cols-3 gap-6">{p.related.map((r) => <PostCard key={r.slug} p={r} />)}</div></section>}
    </article>
  );
}
