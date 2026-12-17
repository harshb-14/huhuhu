import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Download, Send, Eye } from "lucide-react";
import { useAuthedApi, errMsg, API } from "@/lib/api";
import { useAuth } from "@clerk/react";
import { H } from "./Overview";
import { PanelSk } from "@/components/common/Skeleton";

function Preview({ kind, onClose }) {
  const api = useAuthedApi();
  const [html, setHtml] = useState("");
  useEffect(() => { api("get", `/admin/emails/preview/${kind}?site=${encodeURIComponent(window.location.origin)}`).then(setHtml).catch(() => setHtml("<p>Couldn't load preview.</p>")); }, [api, kind]);
  return (
    <div data-testid="email-preview-modal" className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div className="bg-white w-full max-w-2xl h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center px-4 h-12 border-b border-zinc-200"><p className="chip">Preview</p><button data-testid="email-preview-close" onClick={onClose} className="chip hover:text-[var(--brand)]">Close</button></div>
        <iframe data-testid="email-preview-frame" title="Email preview" srcDoc={html} sandbox="allow-same-origin" className="flex-1 w-full" />
      </div>
    </div>
  );
}

const rate = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "–");
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// Per-email performance: opens (estimate), clicks and paid orders within 7 days of a click.
function EmailStats({ k }) {
  const cells = [["Opened", rate(k.opened, k.tracked)], ["Clicked", rate(k.clicked, k.tracked)], ...(k.sells ? [["Orders", k.orders], ["Revenue", inr(k.revenue)]] : [])];
  return (
    <div data-testid={`email-stats-${k.kind}`} className="flex gap-4 font-mono text-xs">
      {cells.map(([l, v]) => <span key={l} className="flex flex-col items-end"><span className="text-zinc-500 text-[10px] uppercase tracking-wider">{l}</span><b className="text-zinc-800">{v}</b></span>)}
    </div>
  );
}

function KindRow({ k, onPreview, onTest }) {
  return (
    <div data-testid={`email-kind-${k.kind}`} className="flex flex-wrap items-center gap-4 py-4 border-b border-zinc-100">
      <div className="flex-1 min-w-[220px]"><p className="font-semibold text-sm flex items-center gap-2">{k.title}{k.top_seller && <span data-testid={`email-top-seller-${k.kind}`} title={`Most revenue this month: ₹${Number(k.month_revenue).toLocaleString("en-IN")}`} className="chip bg-[#FFD60A] text-black px-2 py-0.5">Top seller this month</span>}</p><p className="text-xs text-zinc-500">{k.when}</p></div>
      <span className="font-mono text-xs text-zinc-600">{k.sent} sent{k.failed ? <span className="text-[var(--brand)]"> · {k.failed} failed</span> : ""}</span>
      <EmailStats k={k} />
      <button data-testid={`email-preview-${k.kind}`} onClick={() => onPreview(k.kind)} className="btn-ghost h-9 px-3 text-xs flex items-center gap-1"><Eye size={13} />Preview</button>
      <button data-testid={`email-test-${k.kind}`} onClick={() => onTest(k.kind)} className="btn-ghost h-9 px-3 text-xs flex items-center gap-1"><Send size={13} />Send me a test</button>
    </div>
  );
}

export default function Emails() {
  const api = useAuthedApi();
  const { getToken } = useAuth();
  const [d, setD] = useState(null);
  const [preview, setPreview] = useState(null);
  const load = useCallback(() => api("get", "/admin/emails").then(setD).catch(() => setD(false)), [api]);
  useEffect(() => { load(); }, [load]);
  const test = async (kind) => {
    try { const r = await api("post", `/admin/emails/test/${kind}`); toast.success(`Test sent to ${r.to}`); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    try { const r = await api("post", "/admin/emails/retry"); toast.success(`${r.sent} sent${r.failed ? `, ${r.failed} still failing` : ""}`); load(); } catch (e) { toast.error(errMsg(e)); }
    setRetrying(false);
  };
  const csv = async () => {
    const r = await fetch(`${API}/admin/emails/subscribers.csv`, { headers: { Authorization: `Bearer ${await getToken()}` } });
    const url = URL.createObjectURL(await r.blob());
    Object.assign(document.createElement("a"), { href: url, download: "huhuhu-subscribers.csv" }).click();
    URL.revokeObjectURL(url);
  };
  if (d === null) return <PanelSk rows={4} />;
  if (d === false) return <p className="text-red-600">Couldn't load emails.</p>;
  return (
    <div data-testid="admin-emails">
      <H sub="Every email your customers get, sent automatically. Sender name HuHuHu; when customers reply, it lands in hey@huhuhu.in.">Emails</H>
      <p data-testid="email-stats-note" className="text-xs text-zinc-500 -mt-2 mb-4">Opened is an estimate: some mail apps load images automatically. Orders and revenue count paid orders placed within 7 days of clicking that email; order-update emails only show opens and clicks.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="border border-zinc-200 bg-zinc-50 p-5"><p className="chip text-zinc-500">Email sending</p><p data-testid="emails-status" className={`font-display text-2xl mt-1 ${d.enabled ? "text-green-700" : "text-[var(--brand)]"}`}>{d.enabled ? "On" : "Off"}</p></div>
        <div className="border border-zinc-200 bg-zinc-50 p-5"><p className="chip text-zinc-500">Agreed to offers</p><p data-testid="emails-subscribers" className="font-display text-2xl mt-1">{d.subscribers}</p></div>
        <div className="border border-zinc-200 bg-zinc-50 p-5"><p className="chip text-zinc-500">Unsubscribed</p><p className="font-display text-2xl mt-1">{d.unsubscribed}</p></div>
        <button data-testid="emails-export-csv" onClick={csv} className="border border-zinc-900 p-5 text-left hover:bg-zinc-900 hover:text-white transition-colors"><p className="chip">Subscriber list</p><p className="font-semibold mt-2 flex items-center gap-2 text-sm"><Download size={14} />Download CSV</p></button>
      </div>
      <section className="border border-zinc-200 p-6 mb-6"><p className="font-bold mb-1">Automatic emails</p>
        {d.kinds.map((k) => <KindRow key={k.kind} k={k} onPreview={setPreview} onTest={test} />)}
      </section>
      <section data-testid="emails-log" className="border border-zinc-200 p-6"><div className="flex flex-wrap justify-between items-center gap-3 mb-3"><p className="font-bold">Recently sent</p>
          {d.retryable > 0 && <button data-testid="emails-retry-failed" disabled={retrying} onClick={retry} className="btn-red h-9 px-4 text-xs disabled:opacity-60">{retrying ? "Retrying..." : `Retry ${d.retryable} failed`}</button>}</div>
        <p className="text-xs text-zinc-500 mb-3">Failed emails retry automatically every 30 minutes, up to 6 times.</p>
        {d.log.length ? d.log.map((l, i) => <p key={i} className="flex flex-wrap gap-x-4 text-sm py-1.5 border-b border-zinc-100"><span className="font-mono text-xs text-zinc-500 w-36">{l.created_at.slice(0, 16).replace("T", " ")}</span><span className="flex-1 truncate">{l.subject || l.kind}</span><span className="text-zinc-600 truncate">{l.to}</span><span className={`chip ${l.status === "sent" ? "text-green-700" : "text-[var(--brand)]"}`}>{l.status}</span></p>) : <p className="text-sm text-zinc-500">Nothing sent yet. Emails appear here as orders come in.</p>}
      </section>
      {preview && <Preview kind={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
