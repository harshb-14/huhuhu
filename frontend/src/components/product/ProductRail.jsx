import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import ProductCard from "@/components/product/ProductCard";

export default function ProductRail({ eyebrow, title, items, link, testid }) {
  return (
    <section data-testid={testid} className="max-w-[1440px] mx-auto px-4 md:px-8 py-14">
      <div className="flex items-end justify-between mb-8 gap-4">
        <div>
          <p className="chip text-[var(--brand)] mb-2">{eyebrow}</p>
          <h2 className="font-display text-4xl md:text-5xl uppercase leading-none">{title}</h2>
        </div>
        {link && <Link to={link} className="chip text-zinc-700 hover:text-black flex items-center gap-2 shrink-0 py-2">View all <ArrowRight size={14} /></Link>}
      </div>
      <div className="flex gap-5 overflow-x-auto no-scrollbar snap-x pb-2">
        {items.length ? items.map((p) => <div key={p.id} className="w-[70%] sm:w-[42%] md:w-[30%] lg:w-[23%] shrink-0 snap-start"><ProductCard p={p} /></div>)
          : [0, 1, 2, 3].map((i) => <div key={i} aria-hidden="true" className="w-[70%] sm:w-[42%] md:w-[30%] lg:w-[23%] shrink-0"><div className="aspect-[4/5] bg-zinc-100 animate-pulse" /><div className="h-4 w-3/4 bg-zinc-100 mt-3" /><div className="h-4 w-1/3 bg-zinc-100 mt-2" /></div>)}
      </div>
    </section>
  );
}
