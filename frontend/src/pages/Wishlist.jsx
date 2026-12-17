import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import ProductCard from "@/components/product/ProductCard";
import Seo from "@/components/common/Seo";

export default function Wishlist() {
  const { wish } = useStore();
  return (
    <div data-testid="wishlist-page" className="max-w-[1440px] mx-auto px-4 md:px-8 py-12">
      <Seo title="Wishlist" noindex />
      <p className="chip text-[var(--brand)]">Saved for later (don't wait too long)</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-2">Wishlist</h1>
      {wish.length === 0 ? (
        <div className="py-20 text-center"><p className="font-marker text-2xl text-zinc-600">nothing saved. commitment issues?</p><Link to="/shop" className="btn-red inline-flex h-12 px-6 items-center mt-6 text-xs">Browse fits</Link></div>
      ) : (
        <div className="stagger grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10 mt-10">{wish.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}
