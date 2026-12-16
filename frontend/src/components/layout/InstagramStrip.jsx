import { useEffect, useState } from "react";
import { Instagram, Play } from "lucide-react";
import { pub } from "@/lib/api";
import { useStore } from "@/lib/store";

// Latest posts from the brand's Instagram; hidden until the account is connected and has posts.
export default function InstagramStrip() {
  const { config } = useStore();
  const [posts, setPosts] = useState([]);
  useEffect(() => { pub.get("/instagram/feed").then((r) => setPosts(r.data.posts || [])).catch(() => {}); }, []);
  if (!posts.length) return null;
  const profile = config.content.site.socials?.instagram;
  const handle = profile && profile.replace(/\/+$/, "").split("/").pop();
  return (
    <section data-testid="instagram-strip" className="bg-white border-b border-zinc-200 pb-6">
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-6 flex items-end justify-between gap-4">
        <div><p className="chip text-[var(--brand)] flex items-center gap-2"><Instagram size={14} />On the gram</p><h2 className="font-display text-3xl md:text-4xl uppercase leading-none mt-2">The story, live</h2></div>
        {profile && <a href={profile} target="_blank" rel="noopener noreferrer" data-testid="instagram-strip-follow" className="chip shrink-0 border-2 border-zinc-900 h-10 px-4 flex items-center hover:bg-zinc-900 hover:text-white transition-colors">@{handle}</a>}
      </div>
      <div className="flex overflow-x-auto snap-x no-scrollbar">
        {posts.map((p) => (
          <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" data-testid={`instagram-post-${p.id}`} className="group relative shrink-0 snap-start w-40 sm:w-52 md:w-[calc(100%/6)] aspect-square overflow-hidden bg-zinc-100">
            <img src={p.image} alt={p.caption || "HuHuHu on Instagram"} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            {p.video && <Play size={16} className="absolute top-2 right-2 text-white drop-shadow" />}
            <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors grid place-items-center"><Instagram size={22} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" /></span>
          </a>
        ))}
      </div>
    </section>
  );
}
