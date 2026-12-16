import { Instagram } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import ProductCard from "@/components/product/ProductCard";
import { cdn, inr } from "@/lib/format";

// Opens when a shopper taps an Instagram post: the photo next to every tagged piece, ready to buy.
export default function InstaShopSheet({ post, onClose }) {
  const items = post?.products || [];
  const total = items.reduce((n, p) => n + p.price, 0);
  return (
    <Dialog open={!!post} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="insta-shop-sheet" className="bg-white p-0 gap-0 w-[calc(100vw-1.5rem)] max-w-4xl max-h-[88vh] overflow-y-auto overscroll-contain">
        {post && (
          <div className="grid md:grid-cols-2">
            <div className="relative bg-zinc-100 md:sticky md:top-0 md:self-start">
              <img src={cdn(post.image, 900)} alt={post.caption || `Post by ${post.handle}`} className="h-[38vh] md:h-auto md:aspect-[3/4] w-full object-cover" />
              {post.post_url
                ? <a href={post.post_url} target="_blank" rel="noopener noreferrer" data-testid="insta-sheet-handle" className="absolute top-3 left-3 chip bg-white px-2 py-1 flex items-center gap-1 hover:text-[var(--brand)]"><Instagram size={12} />{post.handle}</a>
                : <span data-testid="insta-sheet-handle" className="absolute top-3 left-3 chip bg-white px-2 py-1 flex items-center gap-1"><Instagram size={12} />{post.handle}</span>}
            </div>
            <div className="p-5 sm:p-6">
              <p className="chip text-[var(--brand)]">Shop this post</p>
              <DialogTitle className="font-display text-3xl sm:text-4xl uppercase leading-none mt-2">Get {post.handle}'s fit</DialogTitle>
              <DialogDescription className="text-sm text-zinc-600 mt-2">
                {post.caption || "Tap a piece to pick your size."}
              </DialogDescription>
              {items.length > 1 && <p data-testid="insta-sheet-total" className="text-sm text-zinc-500 mt-2">{items.length} pieces · {inr(total)} together</p>}
              <div className="grid grid-cols-2 gap-4 mt-5">
                {items.map((p) => <div key={p.slug} data-testid={`insta-sheet-product-${p.slug}`} onClick={(e) => e.target.closest("a[href]") && onClose()}><ProductCard p={p} /></div>)}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
