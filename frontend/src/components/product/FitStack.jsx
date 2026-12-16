import { cdn } from "@/lib/format";

// The outfit as worn: top on the upper body, bottoms below, one continuous figure-height frame.
export default function FitStack({ top, bottom, className = "", testid, eager = false }) {
  return (
    <div data-testid={testid} className={`relative aspect-[3/4] bg-[#f2f2f0] overflow-hidden ${className}`}>
      <div className="absolute inset-x-0 top-0 h-[56%] overflow-hidden">
        {top ? <img key={top.id} src={cdn(top.images[0], 600)} alt={top.name} loading={eager ? "eager" : "lazy"} decoding="async" className="h-full w-full object-cover object-top animate-[fadeIn_.35s_ease]" /> : <Slot label="Pick a top" />}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[44%] overflow-hidden border-t border-white/70">
        {bottom ? <img key={bottom.id} src={cdn(bottom.images[0], 600)} alt={bottom.name} loading={eager ? "eager" : "lazy"} decoding="async" className="h-full w-full object-cover object-[center_70%] animate-[fadeIn_.35s_ease]" /> : <Slot label="Pick sweatpants" />}
      </div>
    </div>
  );
}

const Slot = ({ label }) => <div className="h-full w-full grid place-items-center border-2 border-dashed border-zinc-300 text-xs font-bold uppercase tracking-widest text-zinc-400">{label}</div>;
