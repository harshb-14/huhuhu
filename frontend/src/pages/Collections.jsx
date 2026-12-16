
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useCachedGet } from "@/lib/api";
import { cdn } from "@/lib/format";
import { useStore } from "@/lib/store";
import Seo from "@/components/common/Seo";

export default function Collections() {
  const { config } = useStore();
  const cols = useCachedGet("/collections", null, []);
  return (
    <div data-testid="collections-page" className="max-w-[1400px] mx-auto px-4 md:px-8 py-10">
      <Seo title="Stories | Graphic Apparel Collections" description="Every HuHuHu collection starts with a story. Memes, anime, couple fits, developer humour, travel and more." />
      <p className="chip text-[var(--brand)]">{config.content.site.tagline}</p>
      <h1 className="font-display text-5xl md:text-7xl uppercase leading-none mt-3">Pick your story</h1>
      <div className="grid md:grid-cols-2 gap-5 mt-10">
        {cols.map((c) => (
          <Link key={c.slug} to={`/collections/${c.slug}`} data-testid={`collection-card-${c.slug}`} className="group box grid grid-cols-5 overflow-hidden hover:-translate-y-1 transition-transform bg-white">
            <img src={cdn(c.image, 500)} alt={c.title} loading="lazy" className="col-span-2 h-full min-h-56 w-full object-cover" />
            <div className="col-span-3 p-6 flex flex-col">
              <h2 className="font-display text-3xl uppercase leading-none">{c.title}</h2>
              <p className="text-sm text-zinc-600 mt-3 leading-relaxed flex-1">{c.story}</p>
              <span className="chip mt-4 flex items-center gap-1 text-[var(--brand)]">Read & shop <ArrowUpRight size={12} /></span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
