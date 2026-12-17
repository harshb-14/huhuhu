import { Field } from "@/components/common/Field";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Show } from "@clerk/react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { pub, useAuthedApi, errMsg } from "@/lib/api";

function Stars({ n, onPick, size = 14 }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} onClick={onPick && (() => onPick(i))} data-testid={onPick ? `review-star-${i}` : undefined}
          className={`${i <= n ? "fill-amber-400 text-amber-600" : "text-zinc-300"} ${onPick ? "cursor-pointer" : ""}`} />
      ))}
    </div>
  );
}

function ReviewForm({ productId, onAdded }) {
  const api = useAuthedApi();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { onAdded(await api("post", `/products/${productId}/reviews`, { rating, text })); setText(""); toast.success("Review posted. You're a legend."); }
    catch (er) { toast.error(errMsg(er)); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="bg-white border border-zinc-200 p-6">
      <p className="font-bold mb-3">Rate this fit</p>
      <Stars n={rating} onPick={setRating} size={22} />
      <Field id="rv-text" label="Your review" required className="mt-4"><textarea id="rv-text" data-testid="review-text-input" required minLength={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="How did it make you feel?" className="w-full bg-white border border-zinc-200 p-3 text-sm h-24 outline-none focus:border-zinc-400" /></Field>
      <button data-testid="review-submit-btn" disabled={busy} className="btn-red h-11 px-6 text-xs mt-3">Post review</button>
    </form>
  );
}

export default function Reviews({ product }) {
  const [list, setList] = useState([]);
  useEffect(() => { pub.get(`/products/${product.id}/reviews`).then((r) => setList(r.data)).catch(() => {}); }, [product.id]);
  return (
    <section data-testid="reviews-section" className="max-w-[1440px] mx-auto px-4 md:px-8 py-14 border-t border-zinc-200 grid lg:grid-cols-12 gap-10">
      <div className="lg:col-span-4">
        <p className="chip text-[var(--brand)]">Real ones only</p>
        <h2 className="font-display text-4xl uppercase mt-2">What the gang says</h2>
        {product.reviews_count > 0 ? <div className="flex items-end gap-3 mt-6"><span className="font-display text-7xl leading-none">{product.rating}</span><div className="pb-2"><Stars n={Math.round(product.rating)} /><p className="text-sm text-zinc-500 mt-1">{product.reviews_count.toLocaleString("en-IN")} {product.reviews_count === 1 ? "review" : "reviews"}</p></div></div> : <p data-testid="no-reviews" className="mt-6 text-zinc-600">No reviews yet. Bought it? Be the first to tell its story.</p>}
        <div className="mt-8">
          <Show when="signed-in"><ReviewForm productId={product.id} onAdded={(r) => setList((l) => [r, ...l])} /></Show>
          <Show when="signed-out"><Link to="/sign-in" className="btn-ghost h-11 px-6 text-xs inline-flex items-center">Sign in to write a review</Link></Show>
        </div>
      </div>
      <div className="lg:col-span-8 grid sm:grid-cols-2 gap-4">
        {list.map((r) => (
          <div key={r.id} data-testid="review-item" className="border border-zinc-200 p-6">
            <Stars n={r.rating} />
            <p className="mt-3 text-zinc-800">"{r.text}"</p>
            <p className="chip text-zinc-500 mt-4">{r.name}{r.verified ? " · verified buyer" : ""}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
