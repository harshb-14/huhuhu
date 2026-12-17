import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthedApi, useAuthedImage, errMsg } from "@/lib/api";
import { useStore } from "@/lib/store";
import { isAdmin } from "@/lib/roles";
import { H } from "./Overview";
import { Sk } from "@/components/common/Skeleton";

const TABS = [["active", "Open"], ["resolved", "Resolved"], ["all", "All"]];
const CAT = { order: "Order", delivery: "Delivery", exchange: "Exchange", refund: "Refund", payment: "Payment", product: "Quality", account: "Account", other: "Other" };
const left = (due) => { const h = Math.floor((new Date(due) - Date.now()) / 36e5); return h < 0 ? `${-h}h overdue` : `${h}h left`; };

function Photo({ f }) {
  const src = useAuthedImage(`/admin/tickets/files/${f.id}`);
  if (src === false) return <span className="inline-grid h-24 w-24 border border-zinc-200 place-items-center text-[10px] text-zinc-500">Couldn't load</span>;
  return src ? <a href={src} target="_blank" rel="noreferrer" data-testid={`ticket-attachment-${f.id}`}><img src={src} alt={f.name} className="h-24 w-24 object-cover border border-zinc-200 hover:border-black" /></a>
    : <Sk className="h-24 w-24" />;
}

// Saved answers: fills {name} and {order} so a reply is one tap plus a quick read.
const fill = (text, t) => text.replaceAll("{name}", (t.name || "there").split(" ")[0]).replaceAll("{order}", t.order_number ? `order ${t.order_number}` : "your order");

function Ticket({ t, onSaved, quick = [] }) {
  const api = useAuthedApi();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (status) => {
    setBusy(true);
    try { await api("patch", `/admin/tickets/${t.number}`, { reply, status }); setReply(""); toast.success(status === "resolved" ? "Resolved, customer emailed" : "Reply sent"); onSaved(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Delete ticket ${t.number} and its photos forever?`)) return;
    try { await api("delete", `/admin/tickets/${t.number}`); toast.success("Deleted"); onSaved(); } catch (e) { toast.error(errMsg(e)); }
  };
  const late = t.status !== "resolved" && new Date(t.due_at) < new Date();
  return (
    <details data-testid={`ticket-${t.number}`} className={`border ${late ? "border-[var(--brand)]" : "border-zinc-200"} p-4`}>
      <summary className="flex flex-wrap items-center gap-x-4 gap-y-1 cursor-pointer list-none">
        <span className="font-mono text-xs font-bold">{t.number}</span>
        <span className="chip text-zinc-500">{CAT[t.category]}</span>
        <span className="flex-1 min-w-[180px] font-semibold text-sm truncate">{t.subject}</span>
        <span className="text-xs text-zinc-600">{t.name} · {t.email}</span>
        <span data-testid={`ticket-sla-${t.number}`} className={`chip px-2 py-1 ${t.status === "resolved" ? "bg-green-700 text-white" : late ? "bg-[var(--brand)] text-white" : "bg-[#FFD60A]"}`}>{t.status === "resolved" ? "Resolved" : left(t.due_at)}</span>
      </summary>
      <div className="mt-4 flex flex-col gap-2 text-sm">
        {(t.phone || t.order_number) && <p className="text-xs text-zinc-500">{t.phone && `Phone ${t.phone}`}{t.phone && t.order_number ? " · " : ""}{t.order_number && `Order ${t.order_number}`}</p>}
        {t.messages.map((m, i) => <p key={i} className={`p-3 whitespace-pre-wrap ${m.by === "team" ? "bg-zinc-900 text-white ml-8" : "bg-zinc-100 mr-8"}`}><span className="chip opacity-60 block mb-1">{m.by === "team" ? m.agent || "Team" : "Customer"} · {m.at.slice(0, 16).replace("T", " ")}</span>{m.text}</p>)}
        {t.attachments?.length > 0 && <div data-testid={`ticket-attachments-${t.number}`} className="flex flex-wrap gap-2">{t.attachments.map((f) => <Photo key={f.id} f={f} />)}</div>}
        {quick.length > 0 && (
          <div data-testid={`ticket-quick-${t.number}`} className="flex flex-wrap gap-1.5 mt-2">
            <span className="chip text-zinc-500 self-center mr-1">Quick replies</span>
            {quick.map((q) => <button key={q.id} type="button" data-testid={`quick-${t.number}-${q.id}`} onClick={() => setReply(fill(q.text, t))} className="chip border border-zinc-300 hover:border-black px-2.5 py-1.5 transition-colors">{q.title}</button>)}
          </div>
        )}
        <button type="button" data-testid={`ticket-delete-${t.number}`} onClick={remove} className="chip self-start text-zinc-500 hover:text-[var(--brand)] underline">Delete ticket</button>
        <textarea data-testid={`ticket-reply-${t.number}`} rows={5} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to the customer (emailed to them)" className="field h-auto min-h-[120px] py-2 resize-y" />
        <div className="flex flex-wrap gap-2">
          <button data-testid={`ticket-send-${t.number}`} disabled={busy || !reply.trim()} onClick={() => save(null)} className="btn-dark h-9 px-4 text-xs disabled:opacity-50">Send reply</button>
          {t.status !== "resolved" ? <button data-testid={`ticket-resolve-${t.number}`} disabled={busy} onClick={() => save("resolved")} className="btn-red h-9 px-4 text-xs">{reply.trim() ? "Reply & resolve" : "Mark resolved"}</button>
            : <button data-testid={`ticket-reopen-${t.number}`} disabled={busy} onClick={() => save("open")} className="btn-ghost h-9 px-4 text-xs">Reopen</button>}
        </div>
      </div>
    </details>
  );
}

function QuickManager({ quick, reload }) {
  const api = useAuthedApi();
  const [edit, setEdit] = useState(null);
  const save = async () => {
    try { await api(edit.id ? "put" : "post", `/admin/ticket-replies${edit.id ? `/${edit.id}` : ""}`, { title: edit.title, text: edit.text }); setEdit(null); reload(); toast.success("Saved"); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (q) => { if (!window.confirm(`Delete "${q.title}"?`)) return; try { await api("delete", `/admin/ticket-replies/${q.id}`); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <details data-testid="quick-manager" className="border border-zinc-200 p-4 mb-4">
      <summary className="cursor-pointer font-semibold text-sm">Manage quick replies ({quick.length})</summary>
      <p className="text-xs text-zinc-500 mt-2">Use {"{name}"} for the customer's first name and {"{order}"} for their order number.</p>
      <div className="mt-3 flex flex-col gap-2">
        {quick.map((q) => (
          <div key={q.id} data-testid={`quick-row-${q.id}`} className="flex items-start gap-3 border-b border-zinc-100 pb-2">
            <div className="flex-1 min-w-0"><p className="font-semibold text-sm">{q.title}</p><p className="text-xs text-zinc-600 line-clamp-2">{q.text}</p></div>
            <button data-testid={`quick-edit-${q.id}`} onClick={() => setEdit(q)} className="chip underline">Edit</button>
            <button data-testid={`quick-delete-${q.id}`} onClick={() => del(q)} className="chip underline text-[var(--brand)]">Delete</button>
          </div>
        ))}
      </div>
      {edit ? (
        <div className="mt-3 flex flex-col gap-2">
          <input data-testid="quick-title" className="field" maxLength={40} placeholder="Title, e.g. Size exchange" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
          <textarea data-testid="quick-text" className="field h-auto min-h-[120px] py-2" maxLength={1000} placeholder="Hi {name}, ..." value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
          <div className="flex gap-2"><button data-testid="quick-save" onClick={save} className="btn-dark h-9 px-4 text-xs">Save</button><button onClick={() => setEdit(null)} className="btn-ghost h-9 px-4 text-xs">Cancel</button></div>
        </div>
      ) : <button data-testid="quick-add" onClick={() => setEdit({ title: "", text: "" })} className="btn-ghost h-9 px-4 text-xs mt-3">Add a quick reply</button>}
    </details>
  );
}

export default function Tickets() {
  const api = useAuthedApi();
  const { me } = useStore();
  const [quick, setQuick] = useState([]);
  const loadQuick = useCallback(() => api("get", "/admin/ticket-replies").then(setQuick).catch(() => {}), [api]);
  useEffect(() => { loadQuick(); }, [loadQuick]);
  const [tab, setTab] = useState("active");
  const [d, setD] = useState(null);
  const load = useCallback(() => api("get", `/admin/tickets?status=${tab}`).then(setD).catch(() => setD({ tickets: [], counts: {} })), [api, tab]);
  useEffect(() => { load(); }, [load]);
  return (
    <div data-testid="admin-tickets">
      <H sub="Shopper concerns raised from the footer's Raise a ticket page. The promise on the site: resolved within 48 hours.">Support tickets</H>
      {isAdmin(me) && <QuickManager quick={quick} reload={loadQuick} />}
      {d && <div className="flex flex-wrap gap-3 mb-5">{[["Open", d.counts.open], ["In progress", d.counts.in_progress], ["Overdue", d.counts.overdue], ["Resolved", d.counts.resolved]].map(([l, n]) => <div key={l} className={`border p-3 min-w-[110px] ${l === "Overdue" && n ? "border-[var(--brand)] text-[var(--brand)]" : "border-zinc-200"}`}><p className="chip text-zinc-500">{l}</p><p className="font-mono text-2xl font-bold">{n || 0}</p></div>)}</div>}
      <div className="flex gap-2 mb-4">{TABS.map(([k, l]) => <button key={k} data-testid={`tickets-tab-${k}`} onClick={() => setTab(k)} className={`chip px-3 py-2 border ${tab === k ? "bg-black text-white border-black" : "border-zinc-300"}`}>{l}</button>)}</div>
      <div className="flex flex-col gap-2">{d ? (d.tickets.length ? d.tickets.map((t) => <Ticket key={t.number} t={t} onSaved={load} quick={quick} />) : <p className="text-sm text-zinc-500">No tickets here.</p>) : <p className="text-sm text-zinc-500">Loading...</p>}</div>
    </div>
  );
}
