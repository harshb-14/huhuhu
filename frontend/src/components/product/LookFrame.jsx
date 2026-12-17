import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Maximize2 } from "lucide-react";
import { cdn, inr } from "@/lib/format";

const fade = { WebkitMaskImage: "linear-gradient(#000 0 48%, transparent 53%)", maskImage: "linear-gradient(#000 0 48%, transparent 53%)" };
const SPOTS = { top: "top-[30%]", bottom: "top-[68%]" };

// A person wearing the fit, head to toe. `photo` = one styled photo; otherwise the top's look photo is blended over the bottom's.
export default function LookFrame({ top, bottom, photo, topLook, bottomLook, active, setActive, testid, eager = false, onOpen }) {
  const [own, setOwn] = useState(null);
  const on = active !== undefined ? active : own;
  const pick = setActive || setOwn;
  const load = eager ? "eager" : "lazy";
  const piece = on === "top" ? top : on === "bottom" ? bottom : null;
  return (
    <div data-testid={testid} className="relative aspect-[2/3] bg-[#efefed] overflow-hidden select-none" onClick={() => (on || !onOpen ? pick(null) : onOpen())}>
      {photo ? <img src={cdn(photo, 560)} alt={`${top?.name} with ${bottom?.name}`} loading={load} decoding="async" className="absolute inset-0 h-full w-full object-cover animate-[fadeIn_.35s_ease]" /> : (
        <>
          {bottom && (bottomLook
            ? <img key={`b${bottom.id}`} src={cdn(bottomLook, 560)} alt={bottom.name} loading={load} decoding="async" style={topLook ? undefined : { clipPath: "inset(58% 0 0 0)" }} className="absolute inset-0 h-full w-full object-cover animate-[fadeIn_.35s_ease]" />
            : <img key={`b${bottom.id}`} src={cdn(bottom.images[0], 600)} alt={bottom.name} loading={load} decoding="async" className="absolute inset-x-0 bottom-0 h-[50%] w-full object-contain animate-[fadeIn_.35s_ease]" />)}
          {top && (topLook
            ? <img key={`t${top.id}`} src={cdn(topLook, 560)} alt={top.name} loading={load} decoding="async" style={fade} className="absolute inset-0 h-full w-full object-cover animate-[fadeIn_.35s_ease]" />
            : <img key={`t${top.id}`} src={cdn(top.images[0], 600)} alt={top.name} loading={load} decoding="async" className="absolute inset-x-0 top-0 h-[58%] w-full object-cover object-top animate-[fadeIn_.35s_ease]" />)}
        </>
      )}
      {[["top", top], ["bottom", bottom]].map(([k, p]) => p && (
        <button key={k} type="button" data-testid={`${testid}-spot-${k}`} aria-label={`See ${p.name}`} onClick={(e) => { e.stopPropagation(); pick(on === k ? null : k); }}
          className={`absolute left-1/2 -translate-x-1/2 ${SPOTS[k]} z-10 h-7 w-7 rounded-full grid place-items-center bg-white/90 border-2 ${on === k ? "border-[var(--brand)] scale-110" : "border-white hotspot"} transition-transform`}>
          <span className={`h-2.5 w-2.5 rounded-full ${on === k ? "bg-[var(--brand)]" : "bg-black"}`} />
        </button>
      ))}
      {onOpen && (
        <button type="button" data-testid={`${testid}-open`} aria-label="Shop the model full screen" onClick={(e) => { e.stopPropagation(); onOpen(); }}
          className="absolute z-10 top-2.5 right-2.5 h-8 px-2.5 bg-white/90 hover:bg-white border border-black/10 chip flex items-center gap-1.5"><Maximize2 size={12} />Shop the model</button>
      )}
      {piece && (
        <Link to={`/product/${piece.slug}`} onClick={(e) => e.stopPropagation()} data-testid={`${testid}-tag`}
          className={`absolute z-20 left-3 right-3 ${on === "top" ? "top-[38%]" : "top-[76%]"} bg-white border-2 border-black p-2.5 flex items-center gap-2 animate-[rise_.25s_ease_both]`}>
          <span className="min-w-0 flex-1"><span className="chip text-zinc-500 block">{on === "top" ? "Top" : "Bottoms"}</span><span className="block text-xs font-bold truncate">{piece.name}</span></span>
          <span className="font-mono text-xs font-bold">{inr(piece.price)}</span><ArrowUpRight size={14} />
        </Link>
      )}
    </div>
  );
}

// Flat product shots beside the look; tapping one points at it on the person.
export function PieceThumbs({ top, bottom, active, setActive, testid, labels = false }) {
  return (
    <div className="flex flex-col justify-around gap-3">
      {[["top", top], ["bottom", bottom]].map(([k, p]) => p && (
        <button key={k} type="button" data-testid={`${testid}-thumb-${k}`} onClick={() => setActive(active === k ? null : k)} aria-label={`Show ${p.name}`}
          className={`${labels ? "" : "aspect-square"} w-full bg-white border-2 ${active === k ? "border-black" : "border-transparent"} transition-colors`}>
          <img src={cdn(p.images[0], 240)} alt="" loading="lazy" decoding="async" className={`${labels ? "aspect-square" : "h-full"} w-full object-contain`} />
          {labels && <span data-testid={`${testid}-thumb-${k}-label`} className="block text-left px-1 pb-1"><span className="chip text-[9px] text-zinc-500 block">{k === "top" ? "Top" : "Bottoms"}</span><span className="block font-mono text-[11px] font-bold">{inr(p.price)}</span></span>}
        </button>
      ))}
    </div>
  );
}
