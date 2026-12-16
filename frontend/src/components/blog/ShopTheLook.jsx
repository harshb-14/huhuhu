import ProductCard from "@/components/product/ProductCard";
import { inr } from "@/lib/format";

// "Shop this outfit" strip for blog posts: live product cards picked in Admin → Blog.
export default function ShopTheLook({ items, title }) {
  if (!items?.length) return null;
  const total = items.reduce((n, p) => n + p.price, 0);
  return (
    <section data-testid="shop-the-look" aria-labelledby="shop-the-look-title" className="mt-12 -mx-4 md:-mx-8 px-4 md:px-8 py-8 bg-zinc-50 border-y border-zinc-200">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-6">
        <div>
          <p className="chip text-[var(--brand)]">Shop this outfit</p>
          <h2 id="shop-the-look-title" className="font-display text-3xl sm:text-4xl uppercase leading-none mt-1">Get the look</h2>
        </div>
        {items.length > 1 && <p data-testid="shop-the-look-total" className="text-sm text-zinc-600">{items.length} pieces · {inr(total)} together</p>}
      </div>
      <div className={`grid gap-4 sm:gap-6 ${items.length === 1 ? "grid-cols-2 sm:max-w-xs sm:grid-cols-1" : items.length === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 lg:grid-cols-4"}`}>
        {items.map((p) => <div key={p.id} data-testid={`look-product-${p.slug}`}><ProductCard p={p} /></div>)}
      </div>
      <p className="sr-only">Products featured in {title}</p>
    </section>
  );
}

export const lookLd = (items, site) => items?.length ? {
  "@context": "https://schema.org", "@type": "ItemList", name: "Shop this outfit",
  itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${site}/product/${p.slug}`, name: p.name })),
} : null;
