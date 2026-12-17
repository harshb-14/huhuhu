import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Show, useUser } from "@clerk/react";
import { useAuthedApi, useDownload } from "@/lib/api";
import { Download, RotateCcw, Truck } from "lucide-react";
import { toast } from "sonner";
import { useCachedGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import { inr, stockOf } from "@/lib/format";
import OrderTracker from "@/components/common/OrderTracker";
import Seo from "@/components/common/Seo";
import { ListSk } from "@/components/common/Skeleton";

function Orders() {
  const api = useAuthedApi();
  const { user } = useUser();
  const [orders, setOrders] = useState(null);
  const download = useDownload();
  const { addToCart, setCartOpen } = useStore();
  const live = useCachedGet("/products", { limit: 100 }, []);
  // One tap puts an earlier order back in the bag at today's prices; anything gone or out of stock is called out, never silently skipped.
  const buyAgain = (o) => {
    const byId = new Map((live || []).map((p) => [p.id, p]));
    let added = 0; const missed = [];
    o.items.forEach((i) => {
      const p = byId.get(i.product_id);
      if (p && stockOf(p, i.color, i.size) > 0) { addToCart(p, i.color, i.size, Math.min(i.qty, stockOf(p, i.color, i.size)), false); added += 1; } else missed.push(i.name);
    });
    if (added) setCartOpen(true);
    if (missed.length) toast.warning(`Not available right now: ${missed.join(", ")}`);
  };
  useEffect(() => { api("get", "/orders/mine").then(setOrders).catch(() => setOrders([])); }, [api]);
  return (
    <>
      <p className="chip text-[var(--brand)]">Hey {user?.firstName || "there"}</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-2">Your orders</h1>
      <div className="mt-6 flex flex-wrap gap-3 text-sm">
        <Link to="/refer" className="chip border border-zinc-300 px-3 py-2 hover:border-zinc-900">Invite a friend, get ₹100</Link>
        <Link to="/student" className="chip border border-zinc-300 px-3 py-2 hover:border-zinc-900">Student discount</Link>
      </div>
      <div className="mt-10 space-y-5">
        {orders === null && <ListSk n={3} />}
        {orders?.length === 0 && <div className="py-16 text-center border border-zinc-200"><p className="font-marker text-2xl text-zinc-600">no orders yet. suspicious.</p><Link to="/shop?tag=trending" className="btn-red inline-flex h-12 px-6 items-center mt-6 text-xs">Start shopping</Link></div>}
        {orders?.map((o) => (
          <Link key={o.id} to={`/order/${o.id}`} data-testid={`order-row-${o.order_number}`} className="block border border-zinc-200 p-6 hover:border-zinc-400 transition-colors">
            <div className="flex flex-wrap justify-between gap-4">
              <div><p className="font-mono font-bold">{o.order_number}</p><p className="text-xs text-zinc-500 mt-1">{new Date(o.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })} · {o.items.reduce((a, i) => a + i.qty, 0)} items</p></div>
              <div className="flex -space-x-3">{o.items.slice(0, 4).map((i) => <img key={i.product_id + i.size} src={i.image} alt="" className="h-12 w-10 object-cover border-2 border-black" />)}</div>
              <p className="font-mono font-bold">{inr(o.total)}</p>
            </div>
            <div className="mt-5"><OrderTracker status={o.status} /></div>
            <div className="flex gap-4 mt-4" onClick={(e) => e.preventDefault()}>
              <button data-testid={`buy-again-${o.order_number}`} onClick={() => buyAgain(o)} className="chip flex items-center gap-1 py-1 text-[var(--brand)] hover:text-[var(--brand-dark)]"><RotateCcw size={12} />Buy again</button>
              <button data-testid={`invoice-${o.order_number}`} onClick={() => download(`/orders/${o.id}/invoice`, `HuHuHu-${o.order_number}.pdf`)} className="chip flex items-center gap-1 hover:text-[var(--brand)]"><Download size={12} />Invoice</button>
              {o.awb && (o.tracking_link
                ? <a href={o.tracking_link} target="_blank" rel="noreferrer" data-testid={`courier-track-${o.order_number}`} className="chip flex items-center gap-1 py-1 text-zinc-700 underline underline-offset-2 hover:text-[var(--brand)]"><Truck size={12} />Track with {o.courier || "courier"}</a>
                : <span className="chip flex items-center gap-1 text-zinc-600"><Truck size={12} />{o.courier} {o.awb}</span>)}
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

export default function Account() {
  return (
    <div data-testid="account-page" className="max-w-[1000px] mx-auto px-4 md:px-8 py-12">
      <Seo title="My account" noindex />
      <Show when="signed-in"><Orders /></Show>
      <Show when="signed-out"><Navigate to="/sign-in?redirect=/account" replace /></Show>
    </div>
  );
}
