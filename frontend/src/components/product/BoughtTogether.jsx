import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { pub } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cdn, inr, stockOf } from "@/lib/format";

const firstInStock = (p) => { for (const s of ["M", "L", "S", "XL", "XXL"]) for (const c of p.colors) if (stockOf(p, c.name, s)) return [c.name, s]; return null; };

// "Frequently bought together": one tap adds a matching piece, nudging toward combos/free shipping.
export default function BoughtTogether({ product }) {
  const { addToCart } = useStore();
  const [mate, setMate] = useState(null);
  useEffect(() => {
    pub.get("/products", { params: product.tags?.includes("couple") ? { tag: "couple", limit: 6 } : { category: product.category, sort: "popular", limit: 6 } })
      .then((r) => setMate(r.data.find((x) => x.id !== product.id && firstInStock(x)) || null)).catch(() => {});
  }, [product.id, product.category]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mate) return null;
  const v = firstInStock(mate);
  return (
    <div data-testid="bought-together" className="mt-6 border-2 border-zinc-900 p-4">
      <p className="chip text-zinc-600">Frequently bought together</p>
      <div className="flex items-center gap-3 mt-3">
        <img src={cdn(product.images[0], 160)} alt="" className="h-20 w-16 object-cover" />
        <Plus size={16} className="text-zinc-400" />
        <img src={cdn(mate.images[0], 160)} alt="" className="h-20 w-16 object-cover" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold line-clamp-1">{mate.name}</p>
          <p className="font-mono text-sm">{inr(mate.price)}</p>
          <p className="text-xs text-zinc-500 mt-0.5">{v[0]} / {v[1]}</p>
          <button data-testid="bought-together-add" onClick={() => addToCart(mate, v[0], v[1])} className="chip text-left text-[var(--brand)] hover:underline py-2">+ Add to bag</button>
        </div>
      </div>
    </div>
  );
}
