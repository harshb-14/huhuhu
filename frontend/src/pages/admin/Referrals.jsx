import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { H } from "./Overview";
import { PanelSk } from "@/components/common/Skeleton";

const TONE = { pending: "text-amber-600", rewarding: "text-amber-600", rewarded: "text-green-600", capped: "text-zinc-500", rejected: "text-[var(--brand)]" };
const WHEN = (s) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" }) : "");

export default function Referrals() {
  const api = useAuthedApi();
  const [d, setD] = useState(null);
  const [email, setEmail] = useState("");
  const load = useCallback(() => api("get", "/admin/referrals").then(setD).catch((e) => toast.error(errMsg(e))), [api]);
  useEffect(() => { load(); }, [load]);
  const grant = async (e) => {
    e.preventDefault();
    try { await api("post", "/admin/students/grant", { email }); toast.success("Student discount enabled"); setEmail(""); load(); } catch (er) { toast.error(errMsg(er)); }
  };
  const revoke = async (s) => {
    if (!window.confirm(`Remove student status from ${s.name || s.email}?`)) return;
    try { await api("delete", `/admin/students/${s.user_id}`); toast.success("Removed"); load(); } catch (er) { toast.error(errMsg(er)); }
  };
  if (!d) return <PanelSk rows={5} />;
  return (
    <div data-testid="admin-referrals">
      <H sub="Who invited whom, and who has the student discount">Referrals & students</H>
      <div className="grid grid-cols-3 gap-3 max-w-xl mb-8">
        {[["Waiting for delivery", d.stats.pending], ["Rewards paid", d.stats.rewarded], ["Over the cap", d.stats.capped]].map(([l, v]) => (
          <div key={l} className="border border-zinc-200 p-4"><p className="font-display text-3xl">{v}</p><p className="text-xs text-zinc-500 mt-1">{l}</p></div>
        ))}
      </div>
      <div className="border border-zinc-200 overflow-x-auto mb-10">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left chip text-zinc-500"><tr><th className="p-3">Date</th><th>Referrer</th><th>Friend</th><th>Order</th><th>Status</th><th>Reward code</th></tr></thead>
          <tbody>
            {d.rows.length === 0 && <tr><td colSpan={6} className="p-6 text-zinc-500">No referrals yet.</td></tr>}
            {d.rows.map((r) => (
              <tr key={r.friend_id} className="border-t border-zinc-200">
                <td className="p-3 whitespace-nowrap">{WHEN(r.created_at)}</td><td>{r.referrer}</td><td>{r.friend}</td><td className="font-mono">{r.order_number}</td>
                <td><span className={`chip ${TONE[r.status] || ""}`}>{r.status}</span></td><td className="font-mono">{r.reward_code || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <H sub="Verified by college email, or added by you">Students</H>
      <form onSubmit={grant} className="flex gap-3 max-w-xl mb-5">
        <input data-testid="student-grant-email" type="email" required placeholder="Customer's account email" className="field flex-1" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button data-testid="student-grant-btn" className="btn-red px-5 text-xs">Give student discount</button>
      </form>
      <div className="border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left chip text-zinc-500"><tr><th className="p-3">Customer</th><th>College email</th><th>Verified</th><th>Valid till</th><th /></tr></thead>
          <tbody>
            {d.students.length === 0 && <tr><td colSpan={5} className="p-6 text-zinc-500">No verified students yet.</td></tr>}
            {d.students.map((s) => (
              <tr key={s.user_id} className="border-t border-zinc-200">
                <td className="p-3">{s.name || s.email}</td><td>{s.student.email}{s.student.manual ? " (added by you)" : ""}</td><td>{WHEN(s.student.verified_at)}</td><td>{WHEN(s.student.expires_at)}</td>
                <td className="pr-3 text-right"><button onClick={() => revoke(s)} className="chip text-zinc-500 hover:text-[var(--brand)]">Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
