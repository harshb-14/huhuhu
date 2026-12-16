import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const TOPS = { head: ["Chest", "Length", "Shoulder"], rows: [["S", 40, 27, 8.5], ["M", 42, 28, 9], ["L", 44, 29, 9.5], ["XL", 46, 30, 10], ["XXL", 48, 31, 10.5]] };
const BOTTOMS = { head: ["Waist (relaxed)", "Hip", "Length"], rows: [["S", 28, 40, 39], ["M", 30, 42, 40], ["L", 32, 44, 41], ["XL", 34, 46, 42], ["XXL", 36, 48, 42.5]] };

export default function SizeGuide({ trigger, category }) {
  const { head, rows } = category === "sweatpants" ? BOTTOMS : TOPS;
  const [cm, setCm] = useState(false);
  const v = (n) => (cm ? (n * 2.54).toFixed(0) : n);
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent data-testid="size-guide-dialog" className="bg-zinc-50 border-zinc-200 max-w-lg">
        <DialogTitle className="font-display text-3xl uppercase">Size guide</DialogTitle>
        <p className="text-sm text-zinc-600">{category === "sweatpants" ? "Baggy fit with a stretchy drawcord waist. Between sizes? Take your usual one." : "Oversized fit. Want it extra baggy? Size up. Want it fitted? Size down."}</p>
        <div className="flex gap-2 my-2">
          {[["in", false], ["cm", true]].map(([l, val]) => (
            <button key={l} data-testid={`size-unit-${l}`} onClick={() => setCm(val)} className={`chip px-3 py-1.5 border ${cm === val ? "bg-black text-white border-black" : "border-zinc-300"}`}>{l}</button>
          ))}
        </div>
        <table className="w-full text-sm font-mono">
          <thead><tr className="text-zinc-500 text-left border-b border-zinc-200"><th className="py-2">Size</th>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(([s, a, b, c]) => <tr key={s} className="border-b border-zinc-200"><td className="py-2.5 font-bold">{s}</td><td>{v(a)}</td><td>{v(b)}</td><td>{v(c)}</td></tr>)}</tbody>
        </table>
      </DialogContent>
    </Dialog>
  );
}
