import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, RotateCw, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { festOf } from "@/lib/fest";
import FestFx from "./FestFx";
import Seo from "./Seo";

const COPY = {
  404: { code: "404", title: "This page dipped.", text: "The link is old, typed wrong, or the drop it pointed to has ended." },
  product: { code: "404", title: "This story ended.", text: "That design sold out or was retired. Plenty more stories in the shop." },
  story: { code: "404", title: "This story wrapped up.", text: "That collection isn't around any more. Pick another story or shop what's trending." },
  drop: { code: "404", title: "No drop here.", text: "This drop doesn't exist or has wrapped up. Catch what's live now." },
  post: { code: "404", title: "Post not found.", text: "This journal entry was moved or taken down." },
  order: { code: "404", title: "Order not found.", text: "Sign in with the account you ordered from, or track it with your order ID and phone." },
  crash: { code: "500", title: "Something tripped.", text: "Our bad. Reload the page and you'll be back in a second. Your bag is saved." },
};

function ErrorSearch() {
  const [q, setQ] = useState("");
  const go = useNavigate();
  return (
    <form role="search" data-testid="error-search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) go(`/shop?q=${encodeURIComponent(q.trim())}`); }} className="mt-8 w-full max-w-md flex bg-white text-black border-2 border-white focus-within:border-[var(--plate)]">
      <label className="relative flex-1 min-w-0">
        <Search size={18} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
        <input data-testid="error-search-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search designs" placeholder="Search designs" className="w-full h-12 pl-11 pr-3 text-base bg-transparent outline-none placeholder:text-zinc-400" />
      </label>
      <button type="submit" data-testid="error-search-submit" className="h-12 px-5 bg-zinc-950 text-white chip shrink-0 hover:bg-black">Search</button>
    </form>
  );
}

// Error screens wear the active festival theme (colours, pattern, falling decorations).
export default function ErrorScreen({ kind = 404, standalone = false, bleed = false }) {
  const { config } = useStore() || { config: { theme: {} } };
  const f = festOf(config);
  const c = COPY[kind] || COPY[404];
  const crash = kind === "crash";
  return (
    <section data-testid={`error-screen-${kind}`} className={`relative overflow-hidden fest-surface ${bleed ? "w-screen left-1/2 -translate-x-1/2 -my-14" : ""} ${standalone ? "min-h-[100svh]" : "min-h-[70vh]"} grid place-items-center px-6 py-16`}>
      <Seo title={c.title} noindex />
      <div className="absolute inset-0 fest-pattern opacity-60" aria-hidden="true" />
      <FestFx count={14} />
      <div className="relative z-[2] max-w-xl text-center flex flex-col items-center">
        {standalone && f.festive && f.greet && <p className="chip opacity-80 mb-4">{f.greet}</p>}
        <div className="relative">
          <p aria-hidden="true" className="font-display text-[34vw] sm:text-[12rem] leading-none opacity-15 select-none">{c.code}</p>
        </div>
        <h1 className="font-display uppercase text-4xl sm:text-5xl lg:text-6xl leading-none mt-4">{c.title}</h1>
        <p className="mt-4 text-sm sm:text-base opacity-75 max-w-md">{c.text}</p>
        {!crash && <ErrorSearch />}
        <div className={`flex flex-wrap justify-center gap-3 ${crash ? "mt-8" : "mt-4"}`}>
          {crash
            ? <button type="button" data-testid="error-reload" onClick={() => window.location.reload()} className="btn-red !bg-[var(--plate)] h-12 px-7 text-xs flex items-center gap-2"><RotateCw size={14} />Reload</button>
            : <Link to={config.campaign ? `/drops/${config.campaign.slug}` : "/shop?tag=trending"} data-testid="error-shop" className="btn-red !bg-[var(--plate)] h-12 px-7 text-xs flex items-center gap-2">{config.campaign ? `Shop the ${f.sale}` : "Shop trending"}<ArrowUpRight size={14} /></Link>}
          <a href="/" data-testid="error-home" className="h-12 px-7 text-xs font-extrabold uppercase tracking-wider border border-current grid place-items-center hover:opacity-80">Back home</a>
          {kind === "order" && <Link to="/track" data-testid="error-track" className="h-12 px-7 text-xs font-extrabold uppercase tracking-wider border border-current grid place-items-center">Track order</Link>}
        </div>
      </div>
    </section>
  );
}
