import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { pub } from "@/lib/api";
import { cdn } from "@/lib/format";
import { useStore } from "@/lib/store";
import Seo from "@/components/common/Seo";
import Socials from "@/components/common/Socials";

const CHAPTERS = [
  ["01", "Why we started", "Most streetwear we saw either cost a month's pocket money or said absolutely nothing. Plain logos, copy-paste trends, the same tee on everyone at the mall. We wanted clothes that felt like us: loud when we're loud, soft when it's a 2AM-thoughts kind of night, and always a little bit of an inside joke. So HuHuHu was born, with one rule: life's too short to wear something boring."],
  ["02", "What's in the name", "HuHuHu is that laugh you can't hold in when the group chat drops the perfect meme. It's half a giggle, half a secret, and fully us. Our mascot, the little hooded guy who's always peeking, is the friend who's in on every joke. Spot him on the back of a hoodie and you'll know you're among your people."],
  ["03", "Beyond trends", "Trends come and go in a week. Stories stay. Every design we drop starts with one, whether it's a meme your friends quote, an anime arc that broke you, a line of code that finally ran, a festival back home or a state whose language you grew up with. We put the pop in pop culture and make it yours to wear."],
  ["04", "Fits, not just pieces", "We design heavyweight hoodies, oversized tees and sweatpants to be worn together. Build a full fit in the Fit Builder, see it on a real person head to toe, pick both sizes and add the whole look in one tap. Then share it with the group chat and let them be jealous."],
  ["05", "The neighbourhood store vibe", "We want to be your favourite, friendly store, just online. A real person from our team reads every ticket, every DM and every mail. Exchanges are simple, checkout is secure on UPI and cards, and everything ships across India."],
  ["06", "Designed in India, for India", "Every graphic is designed here, for the people who live here. Hinglish one-liners, anime arcs, festival drops and travel stories from every corner of the country. Made for the ones who'd rather stand out than fit in."],
];

const Chapter = ([n, h, t], i) => (
  <section key={n} data-testid={`about-chapter-${n}`} className={`grid md:grid-cols-[120px_minmax(0,1fr)] gap-4 md:gap-10 py-10 md:py-14 border-t border-zinc-200 rise`} style={{ animationDelay: `${i * 0.05}s` }}>
    <span className="font-display text-5xl md:text-7xl leading-none text-[var(--brand)]">{n}</span>
    <div className="max-w-2xl"><h2 className="font-display text-3xl md:text-5xl uppercase leading-none">{h}</h2><p className="text-zinc-600 leading-relaxed mt-4">{t}</p></div>
  </section>
);

export default function About() {
  const { config } = useStore();
  const [cols, setCols] = useState([]);
  useEffect(() => { pub.get("/collections").then((r) => setCols(r.data.slice(0, 6))).catch(() => {}); }, []);
  return (
    <div data-testid="about-page">
      <Seo title="About us: the story behind HuHuHu" description="Why HuHuHu exists, what the name means and how every outfit tells a story. Streetwear designed in India, for India." path="/about" />
      <header className="bg-zinc-950 text-white fest-skin">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-16 md:py-24">
          <p className="chip text-[var(--fest-gold)]">Who we are</p>
          <h1 data-testid="about-title" className="font-display uppercase leading-[.9] text-5xl sm:text-7xl lg:text-8xl mt-4 max-w-5xl">Beyond trends. Every outfit tells a story.</h1>
          <p className="text-white/70 max-w-xl mt-6">HuHuHu is streetwear for people who laugh too loud, quote memes in real life and want their clothes to say something.</p>
        </div>
      </header>
      {cols.length > 0 && (
        <div data-testid="about-photo-strip" className="grid grid-cols-3 md:grid-cols-6">
          {cols.map((c) => <Link key={c.slug} to={`/collections/${c.slug}`} aria-label={c.title} className="group overflow-hidden"><img src={cdn(c.image, 400)} alt={c.title} loading="lazy" className="aspect-square w-full object-cover transition-transform duration-700 group-hover:scale-105" /></Link>)}
        </div>
      )}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-6">{CHAPTERS.map(Chapter)}</div>
      <section className="max-w-[1400px] mx-auto px-4 md:px-8 pb-6">
        <div className="bg-[var(--brand)] text-white p-8 md:p-12 grid md:grid-cols-[minmax(0,1fr)_auto] gap-6 items-end">
          <div><p className="font-display text-3xl md:text-5xl uppercase leading-none">Come say hi</p><p className="text-white/85 mt-3 max-w-lg">Follow the story, tag us in your fits, or raise a ticket if anything's not right. Fair warning: chill vibes only.</p></div>
          <div className="flex flex-wrap items-center gap-3">
            <Socials testid="about-socials" dark always />
            <Link to="/shop?tag=trending" data-testid="about-shop-btn" className="h-11 px-5 bg-white text-black chip flex items-center gap-2">Shop the story <ArrowUpRight size={14} /></Link>
          </div>
        </div>
      </section>
      <p className="sr-only">{config.content.site.tagline}</p>
    </div>
  );
}
