import { Field, ReqNote } from "@/components/common/Field";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, LifeBuoy, Search } from "lucide-react";
import { toast } from "sonner";
import { pub, errMsg } from "@/lib/api";
import Seo from "@/components/common/Seo";
import PhotoPicker from "@/components/common/PhotoPicker";

const CATS = [["order", "Order"], ["delivery", "Delivery"], ["exchange", "Exchange / size"], ["refund", "Refund"], ["payment", "Payment"], ["product", "Product quality"], ["account", "Account"], ["other", "Something else"]];
const STATUS = { open: "Received", in_progress: "Being worked on", resolved: "Resolved" };
const when = (iso) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function RaiseForm({ onDone }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", order_number: "", category: "order", subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const r = await pub.post("/tickets", { ...f, attachments: photos.map((p) => p.id) }); onDone({ number: r.data.number, email: f.email }); window.scrollTo({ top: 0, behavior: "smooth" }); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  const field = "field h-12 w-full";
  return (
    <form data-testid="ticket-form" onSubmit={submit} className="grid sm:grid-cols-2 gap-3">
      <ReqNote className="sm:col-span-2 -mb-1" />
      <Field id="t-name" label="Your name" required><input id="t-name" data-testid="ticket-name" required minLength={2} autoComplete="name" value={f.name} onChange={set("name")} className={field} /></Field>
      <Field id="t-email" label="Email" required><input id="t-email" data-testid="ticket-email" required type="email" autoComplete="email" value={f.email} onChange={set("email")} className={field} /></Field>
      <Field id="t-phone" label="Mobile (optional)"><input id="t-phone" data-testid="ticket-phone" inputMode="numeric" pattern="[6-9][0-9]{9}" title="10-digit mobile number" autoComplete="tel-national" value={f.phone} onChange={set("phone")} className={field} /></Field>
      <Field id="t-order" label="Order number (optional)"><input id="t-order" data-testid="ticket-order" placeholder="e.g. HU00000123" value={f.order_number} onChange={set("order_number")} className={field} /></Field>
      <div className="sm:col-span-2 flex flex-wrap gap-2" role="radiogroup" aria-label="What is it about?">
        {CATS.map(([k, l]) => <button key={k} type="button" data-testid={`ticket-cat-${k}`} aria-pressed={f.category === k} onClick={() => setF((x) => ({ ...x, category: k }))}
          className={`chip px-3 py-2 border transition-colors ${f.category === k ? "bg-black text-white border-black" : "border-zinc-300 hover:border-black"}`}>{l}</button>)}
      </div>
      <Field id="t-subject" label="Subject" required className="sm:col-span-2"><input id="t-subject" data-testid="ticket-subject" required minLength={4} maxLength={120} placeholder="e.g. Need a size exchange" value={f.subject} onChange={set("subject")} className={field} /></Field>
      <Field id="t-message" label="What happened?" required className="sm:col-span-2"><textarea id="t-message" data-testid="ticket-message" required minLength={10} maxLength={2000} rows={7} placeholder="What you ordered, what went wrong and how we can make it right." value={f.message} onChange={set("message")} className="field py-3 h-auto min-h-[170px] leading-relaxed sm:col-span-2 resize-y" /></Field>
      <PhotoPicker value={photos} onChange={setPhotos} onBusy={setUploading} />
      <button data-testid="ticket-submit" disabled={busy || uploading} className="btn-red h-12 text-xs sm:col-span-2">{busy ? "Raising..." : uploading ? "Uploading photos..." : "Raise ticket"}</button>
    </form>
  );
}

function Status({ init }) {
  const [q, setQ] = useState(init);
  const [t, setT] = useState(null);
  const [busy, setBusy] = useState(false);
  const look = async (e) => {
    e?.preventDefault(); setBusy(true);
    const viaLink = init.key && q.number.trim().toUpperCase() === init.number.toUpperCase();
    try { setT((await pub.get(`/tickets/${encodeURIComponent(q.number.trim())}`, { params: viaLink ? { key: init.key } : { email: q.email.trim() } })).data); }
    catch (er) { setT(null); toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  useEffect(() => { if (init.number && (init.email || init.key)) look(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <form onSubmit={look} className="grid sm:grid-cols-[1fr_1fr_auto] gap-3">
        <ReqNote className="sm:col-span-3 -mb-1" />
        <Field id="s-number" label="Ticket number" required><input id="s-number" data-testid="status-number" required placeholder="e.g. TKT48213907" value={q.number} onChange={(e) => setQ((x) => ({ ...x, number: e.target.value }))} className="field h-12 w-full uppercase placeholder:normal-case" /></Field>
        <Field id="s-email" label="Email used" required={!init.key}><input id="s-email" data-testid="status-email" required={!init.key} type="email" autoComplete="email" value={q.email} onChange={(e) => setQ((x) => ({ ...x, email: e.target.value }))} className="field h-12 w-full" /></Field>
        <button data-testid="status-submit" disabled={busy} className="btn-dark h-12 px-6 self-end text-xs flex items-center justify-center gap-2"><Search size={14} />Check</button>
      </form>
      {t && (
        <div data-testid="ticket-status-card" className="mt-6 border-2 border-black p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-display text-2xl uppercase">{t.number}</p>
            <span data-testid="ticket-status" className={`chip px-2.5 py-1.5 ${t.status === "resolved" ? "bg-green-700 text-white" : "bg-[#FFD60A] text-black"}`}>{STATUS[t.status]}</span>
          </div>
          <p className="font-semibold mt-1">{t.subject}</p>
          <p className="text-xs text-zinc-500 mt-1">Raised {when(t.created_at)} · {t.status === "resolved" ? `resolved ${when(t.resolved_at)}` : `we'll resolve it by ${when(t.due_at)}`}</p>
          {t.attachments?.length > 0 && <p data-testid="ticket-status-photos" className="text-xs text-zinc-600 mt-1">{t.attachments.length} photo{t.attachments.length > 1 ? "s" : ""} attached</p>}
          <ol className="mt-4 flex flex-col gap-3">
            {t.messages.map((m, i) => <li key={i} className={`p-3 text-sm ${m.by === "team" ? "bg-zinc-900 text-white ml-6" : "bg-zinc-100 mr-6"}`}><p className="chip opacity-70 mb-1">{m.by === "team" ? "HuHuHu team" : "You"} · {when(m.at)}</p><p className="whitespace-pre-wrap">{m.text}</p></li>)}
          </ol>
        </div>
      )}
    </div>
  );
}

export default function Support() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get("ticket") ? "status" : "raise");
  const [done, setDone] = useState(null);
  return (
    <div data-testid="support-page" className="max-w-3xl mx-auto px-4 md:px-8 py-12">
      <Seo title="Help & support: raise a ticket" description="Raise a support ticket for orders, delivery, exchanges or refunds. Every concern is resolved within 48 hours." path="/support" />
      <p className="chip text-[var(--brand)] flex items-center gap-2"><LifeBuoy size={14} />Help & support</p>
      <h1 className="font-display text-4xl sm:text-5xl uppercase leading-none mt-2">Tell us. We'll fix it.</h1>
      <p className="text-zinc-600 mt-3 text-sm"><Clock size={15} className="inline -mt-0.5 mr-1.5" />Every concern is resolved within <b className="text-black">48 hours</b>. You get a ticket number and email updates.</p>
      <p className="text-xs text-zinc-500 mt-2 [&_a]:inline-block [&_a]:py-2">Quick answers first? <Link to="/track" className="underline">Track your order</Link> · <Link to="/policies/returns" className="underline">Exchanges & returns</Link> · <Link to="/policies/grievance" className="underline">Grievance redressal</Link></p>
      <div className="flex gap-2 mt-8 border-b border-zinc-200">
        {[["raise", "Raise a ticket"], ["status", "Check ticket status"]].map(([k, l]) => <button key={k} data-testid={`support-tab-${k}`} onClick={() => { setTab(k); if (k === "raise") setDone(null); }} className={`chip px-4 py-3 -mb-px border-b-2 ${tab === k ? "border-black" : "border-transparent text-zinc-500"}`}>{l}</button>)}
      </div>
      <div className="mt-6">
        {done && tab === "raise" ? (
          <div data-testid="ticket-done" className="border-2 border-black p-6">
            <CheckCircle2 className="text-green-700" />
            <p className="font-display text-3xl uppercase mt-2">Ticket {done.number} raised</p>
            <p className="text-sm text-zinc-600 mt-2">We've emailed a copy to {done.email}. Our team will resolve it within 48 hours. Keep the number handy to check progress.</p>
            <button data-testid="ticket-done-status" onClick={() => setTab("status")} className="btn-dark h-11 px-5 text-xs mt-4">Check status</button>
          </div>
        ) : null}
        {tab === "raise" && !done && <RaiseForm onDone={setDone} />}
        {tab === "status" && <Status init={{ number: done?.number || params.get("ticket") || "", email: done?.email || "", key: done?.key || params.get("key") || "" }} />}
      </div>
    </div>
  );
}
