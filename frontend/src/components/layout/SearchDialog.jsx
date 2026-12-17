import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Search } from "lucide-react";
import { pub } from "@/lib/api";
import { push } from "@/lib/dl";
import { cdn, inr } from "@/lib/format";

const HOT = ["moye moye", "delulu", "oversized tee", "hoodie", "rizz"];

export default function SearchDialog({ open, onOpenChange }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState([]);
  const nav = useNavigate();
  useEffect(() => {
    const t = setTimeout(() => pub.get("/products", { params: { q: q || undefined, limit: 6 } }).then((r) => setRes(r.data)).catch(() => setRes([])), 200);
    return () => clearTimeout(t);
  }, [q]);
  const go = (path, term) => { if (term && term.trim()) push("search", { search_term: term.trim().toLowerCase() }); onOpenChange(false); setQ(""); nav(path); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-zinc-50 border-zinc-200 max-w-2xl p-0 gap-0">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <form onSubmit={(e) => { e.preventDefault(); go(`/shop?q=${encodeURIComponent(q)}`, q); }} className="flex items-center gap-3 border-b border-zinc-200 px-5">
          <Search size={18} className="text-zinc-500" />
          <input autoFocus data-testid="search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search memes, hoodies, stories..." className="bg-transparent h-16 w-full outline-none text-lg" />
        </form>
        <div className="p-5">
          <div className="flex flex-wrap gap-2 mb-5">
            {HOT.map((h) => <button key={h} onClick={() => setQ(h)} className="chip border border-zinc-200 px-3 py-1.5 hover:border-[var(--brand)]">{h}</button>)}
          </div>
          <div className="grid gap-1">
            {res.map((p) => (
              <button key={p.id} data-testid={`search-result-${p.slug}`} onClick={() => go(`/product/${p.slug}`, q)} className="flex items-center gap-4 p-2 hover:bg-zinc-100 text-left">
                <img src={cdn(p.images[0], 120)} alt="" className="h-14 w-12 object-cover" />
                <span className="flex-1 font-semibold">{p.name}</span>
                <span className="font-mono text-sm">{inr(p.price)}</span>
              </button>
            ))}
            {!res.length && <p className="text-zinc-500 text-sm">Nothing here. Try another word.</p>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
