import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useParams, Navigate } from "react-router-dom";
import { Show } from "@clerk/react";
import { useAuthedApi, useDownload } from "@/lib/api";
import { Download } from "lucide-react";
import { inr } from "@/lib/format";
import { purchase, push } from "@/lib/dl";
import OrderTracker from "@/components/common/OrderTracker";
import ErrorScreen from "@/components/common/ErrorScreen";
import Seo from "@/components/common/Seo";
import { OrderSk } from "@/components/common/Skeleton";

function Body() {
  const { id } = useParams();
  const api = useAuthedApi();
  const [o, setO] = useState(null);
  const download = useDownload();
  const [ref, setRef] = useState(null);
  useEffect(() => { api("get", "/referral/me").then(setRef).catch(() => {}); }, [api]);
  useEffect(() => { toast.dismiss(); api("get", `/orders/${id}`).then(setO).catch(() => setO(false)); }, [id, api]);
  useEffect(() => { if (o && o.payment_status === "paid") purchase(o); }, [o]);
  if (o === false) return <ErrorScreen kind="order" bleed />;
  if (!o) return <OrderSk />;
  return (
    <div className="grid lg:grid-cols-12 gap-10">
      <div className="lg:col-span-7">
        <p className="font-marker text-3xl text-[var(--brand)] -rotate-2">huhuhu! your story begins.</p>
        <h1 className="font-display text-6xl md:text-8xl uppercase leading-[.9] mt-3">Order<br />locked in.</h1>
        <p className="text-zinc-600 mt-6 max-w-md">We're getting your order made now (each piece is printed fresh). Receipt sent to {o.address.email || o.email}. We'll email you when it ships, goes out for delivery and lands.</p>
        <div className="mt-8 grid grid-cols-2 gap-4 max-w-md">
          <div className="border border-zinc-200 p-4"><p className="chip text-zinc-500">Order no.</p><p data-testid="order-number" className="font-mono font-bold text-lg mt-1">{o.order_number}</p></div>
          <div className="border border-zinc-200 p-4"><p className="chip text-zinc-500">Next step</p><p className="font-bold text-lg mt-1 leading-tight">Tracking link by email</p></div>
        </div>
        <div className="mt-8 max-w-md"><OrderTracker status={o.status} /></div>
        <div data-testid="order-share" className="mt-8 max-w-md border-2 border-dashed border-zinc-300 p-4">
          <p className="font-bold">{ref ? `Send a friend ₹${ref.friend_perk} off. Get ₹${ref.reward} when theirs arrives.` : "Show the gang your pick."}</p>
          <p className="text-sm text-zinc-600 mt-1">{ref ? "Your personal link gives them ₹100 off their first order." : "Tag us on Instagram when it arrives and we may feature your fit."}</p>
          <a onClick={() => push("share", { method: "whatsapp", content_type: "referral", item_id: ref?.code })} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(ref ? `Get ₹${ref.friend_perk} off your first HuHuHu order (above ₹${ref.friend_min}). Use my link: ${window.location.origin}/?ref=${ref.code}` : `Just ordered from HuHuHu. Check it out: ${window.location.origin}`)}`} className="btn-ghost mt-3 inline-flex h-10 items-center px-4 text-[11px]">Share on WhatsApp</a>
        </div>
        <div className="flex gap-3 mt-10">
          <Link to="/shop?tag=trending" data-testid="continue-shopping-btn" className="btn-red h-12 px-6 inline-flex items-center text-xs">Keep shopping</Link>
          <button data-testid="download-invoice-btn" onClick={() => download(`/orders/${o.id}/invoice`, `HuHuHu-${o.order_number}.pdf`)} className="btn-dark h-12 px-6 inline-flex items-center gap-2 text-xs"><Download size={14} />Invoice</button>
          <Link to="/account" data-testid="view-orders-btn" className="btn-ghost h-12 px-6 inline-flex items-center text-xs">My orders</Link>
        </div>
      </div>
      <div className="lg:col-span-5 bg-zinc-50 border border-zinc-200 p-6 md:p-8 self-start">
        <p className="font-display text-2xl uppercase mb-4">Receipt</p>
        {o.items.map((i) => (
          <div key={i.product_id + i.size} className="flex gap-3 py-3 border-b border-zinc-200">
            <img src={i.image} alt="" className="h-16 w-14 object-cover" />
            <div className="flex-1 text-sm"><p className="font-semibold">{i.name}</p><p className="chip text-zinc-500 mt-1">{i.color} / {i.size} × {i.qty}</p></div>
            <span className="font-mono text-sm">{inr(i.price * i.qty)}</span>
          </div>
        ))}
        <div className="space-y-1.5 text-sm mt-4">
          {o.discount > 0 && <div className="flex justify-between text-green-600"><span>Discount ({o.coupon})</span><span>-{inr(o.discount)}</span></div>}
          <div className="flex justify-between text-zinc-600"><span>Shipping</span><span>{o.shipping ? inr(o.shipping) : "FREE"}</span></div>
          <div className="flex justify-between font-bold text-lg"><span>Total</span><span data-testid="order-total" className="font-mono">{inr(o.total)}</span></div>
          <p className="chip text-zinc-500 pt-2">Paid online · Razorpay</p>
        </div>
      </div>
    </div>
  );
}

export default function OrderSuccess() {
  return (
    <div data-testid="order-success-page" className="max-w-[1200px] mx-auto px-4 md:px-8 py-14">
      <Seo title="Order confirmed" noindex />
      <Show when="signed-in"><Body /></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </div>
  );
}
