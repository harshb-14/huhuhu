import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, PackageCheck } from "lucide-react";
import { pub, errMsg } from "@/lib/api";
import { cdn } from "@/lib/format";
import OrderTracker from "@/components/common/OrderTracker";
import { Field, ReqNote } from "@/components/common/Field";
import Seo from "@/components/common/Seo";

export default function Track() {
  const [sp] = useSearchParams();
  const [num, setNum] = useState(sp.get("order") || "");
  const [phone, setPhone] = useState("");
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { setRes((await pub.get("/track", { params: { order_number: num.trim(), phone: phone.trim() } })).data); }
    catch (ex) { setRes(null); setErr(errMsg(ex)); }
    setBusy(false);
  };
  return (
    <div data-testid="track-page" className="max-w-3xl mx-auto px-4 md:px-8 py-12">
      <Seo title="Track Your Order" description="Track your HuHuHu order with your order number and phone number. See live courier updates, the expected delivery date and every step to your door." />
      <p className="chip text-[var(--brand)]">Where's my fit?</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-2">Track your order</h1>
      <form onSubmit={go} className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 mt-8">
        <ReqNote className="sm:col-span-3 -mb-1" />
        <Field id="tr-order" label="Order number" required><input id="tr-order" data-testid="track-order-input" required value={num} onChange={(e) => setNum(e.target.value)} placeholder="e.g. HU12345678" className="field w-full uppercase placeholder:normal-case" /></Field>
        <Field id="tr-phone" label="Phone number" required><input id="tr-phone" data-testid="track-phone-input" required inputMode="numeric" autoComplete="tel-national" maxLength={10} pattern="\d{10}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10 digits" className="field w-full" /></Field>
        <button data-testid="track-submit-btn" disabled={busy} className="btn-red h-11 px-6 self-end text-xs flex items-center gap-2 justify-center"><Search size={14} />Track</button>
      </form>
      {err && <p data-testid="track-error" className="text-sm text-red-600 mt-4">{err}</p>}
      {res && (
        <div data-testid="track-result" className="box p-6 mt-8">
          <div className="flex flex-wrap justify-between gap-3">
            <div><p className="font-mono font-bold text-lg">{res.order_number}</p><p className="text-xs text-zinc-500">Placed {new Date(res.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p></div>
            {res.awb && <p className="text-sm"><b>{res.courier || "Courier"}</b> · AWB <span className="font-mono">{res.awb}</span>{res.tracking_link && <> · <a href={res.tracking_link} target="_blank" rel="noreferrer" data-testid="courier-track-link" className="font-semibold underline underline-offset-2 hover:text-[var(--brand)]">Live courier tracking</a></>}</p>}
          </div>
          <div className="flex gap-2 mt-4">{res.items.map((i) => <img key={i.name + i.image} src={cdn(i.image, 120)} alt={i.name} className="h-16 w-12 object-cover" />)}</div>
          <div className="mt-6"><OrderTracker status={res.status} /></div>
          {res.events.length > 0 && (
            <ol className="mt-6 border-l-2 border-zinc-900 pl-5 space-y-4">
              {res.events.map((ev, i) => <li key={i}><p className="font-semibold text-sm flex items-center gap-2"><PackageCheck size={14} />{ev.status}</p><p className="text-xs text-zinc-500">{ev.date} · {ev.location}</p></li>)}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
