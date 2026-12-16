import { useState } from "react";
import { Wand2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const SIZES = ["S", "M", "L", "XL", "XXL"];
const Q = [
  { key: "height", q: "How tall are you?", opts: [["Under 5'5\"", 0], ["5'5\" – 5'9\"", 1], ["5'10\" – 6'0\"", 2], ["Over 6'0\"", 3]] },
  { key: "build", q: "Your build?", opts: [["Lean", 0], ["Athletic", 1], ["Broad / Heavy", 2]] },
  { key: "fit", q: "How do you like it?", opts: [["True oversized (as designed)", 0], ["Extra baggy", 1], ["Closer, less baggy", -1]] },
];

export const recommend = ({ height, build, fit }) => SIZES[Math.max(0, Math.min(4, Math.round(height * 0.75 + build * 0.9) + fit))];

// 3 taps to the right size: cuts the #1 reason for abandoned apparel carts (size doubt).
export default function SizeFinder({ sizes, onPick }) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState({});
  const step = Q.findIndex((x) => a[x.key] === undefined);
  const done = step === -1;
  const size = done ? recommend(a) : null;
  const available = size && sizes.includes(size);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setA({}); }}>
      <DialogTrigger asChild>
        <button data-testid="size-finder-btn" className="chip text-[var(--brand)] hover:underline flex items-center gap-1 py-2"><Wand2 size={12} />Find my size</button>
      </DialogTrigger>
      <DialogContent className="bg-white max-w-md">
        <DialogTitle className="font-display text-3xl uppercase">Size finder</DialogTitle>
        <div className="flex gap-1 mt-1">{Q.map((x, i) => <span key={x.key} className={`h-1 flex-1 ${i < (done ? 3 : step) ? "bg-[var(--brand)]" : "bg-zinc-200"}`} />)}</div>
        {!done ? (
          <div key={step} className="page-in">
            <p className="font-bold text-lg mt-4">{Q[step].q}</p>
            <div className="grid gap-2 mt-4">
              {Q[step].opts.map(([label, v]) => (
                <button key={label} data-testid={`sf-${Q[step].key}-${v}`} onClick={() => setA({ ...a, [Q[step].key]: v })} className="border-2 border-zinc-200 hover:border-zinc-900 h-12 px-4 text-left font-semibold transition-colors">{label}</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="page-in text-center py-4">
            <p className="text-sm text-zinc-600">Your perfect HuHuHu size</p>
            <p data-testid="sf-result" className="font-display text-8xl mt-2">{size}</p>
            <p className="text-xs text-zinc-500 mt-2">Built for our oversized cut. Not perfect? Tension-free exchange within 7 days.</p>
            <button data-testid="sf-apply" disabled={!available} onClick={() => { onPick(size); setOpen(false); setA({}); }} className="btn-red w-full h-12 mt-6 text-sm">{available ? `Select ${size}` : `${size} is sold out in this colour`}</button>
            <button onClick={() => setA({})} className="text-xs underline text-zinc-500 mt-3">Start over</button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
