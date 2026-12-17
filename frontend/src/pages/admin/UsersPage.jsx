import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { UserPlus, X } from "lucide-react";
import { useAuthedApi, errMsg } from "@/lib/api";
import { H } from "./Overview";
import { PanelSk } from "@/components/common/Skeleton";

const ROLE_HELP = { owner: "Everything, including adding or removing admins", admin: "Everything except managing admins and owners", staff: "Orders and stock only", member: "Customer" };
const inp = "bg-white border border-zinc-200 h-10 px-3 text-sm outline-none focus:border-zinc-500";

function Invite({ roles, onDone }) {
  const api = useAuthedApi();
  const team = roles.filter((r) => r !== "member");
  const [f, setF] = useState({ email: "", role: team.includes("staff") ? "staff" : team[0] });
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) return setErr("Enter a valid email");
    setErr("");
    try { const r = await api("post", "/invites", { ...f, email: f.email.trim() }); toast.success(r.applied ? "Role updated for their account" : "Invite saved. They get access when they sign up with this email."); setF({ ...f, email: "" }); onDone(); }
    catch (x) { setErr(errMsg(x)); }
  };
  if (!team.length) return null;
  return (
    <form data-testid="team-invite-form" onSubmit={submit} noValidate className="border border-zinc-200 p-5 mb-6">
      <p className="font-bold mb-3 flex items-center gap-2"><UserPlus size={16} />Add a team member</p>
      <div className="flex flex-wrap gap-2">
        <input data-testid="team-invite-email" type="email" placeholder="their@email.com" className={`${inp} flex-1 min-w-[200px]`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <select data-testid="team-invite-role" className={inp} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{team.map((r) => <option key={r} value={r}>{r}</option>)}</select>
        <button data-testid="team-invite-submit" className="btn-red h-10 px-5 text-xs">Add</button>
      </div>
      {err && <p data-testid="team-invite-error" className="text-xs text-[var(--brand)] mt-2">{err}</p>}
      <p className="text-xs text-zinc-500 mt-2">{ROLE_HELP[f.role]}. They sign in with Google or email using this address.</p>
    </form>
  );
}

export default function UsersPage() {
  const api = useAuthedApi();
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");
  const [teamOnly, setTeamOnly] = useState(true);
  const load = useCallback(() => api("get", `/users?team=${teamOnly}&q=${encodeURIComponent(q)}`).then(setData).catch(() => setData(false)), [api, teamOnly, q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const setRole = async (u, role) => {
    if (role === "member" && !window.confirm(`Remove ${u.email} from the team?`)) return;
    try { await api("patch", `/users/${u.user_id}/role`, { role }); toast.success("Role updated"); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const cancel = async (email) => { try { await api("delete", `/invites/${encodeURIComponent(email)}`); load(); } catch (e) { toast.error(errMsg(e)); } };
  if (data === false) return <p className="text-red-600">Couldn't load people.</p>;
  if (!data) return <PanelSk rows={4} />;
  return (
    <div data-testid="admin-users">
      <H sub="Owner: everything. Admin: everything except other admins. Staff: orders and stock.">Team & customers</H>
      <Invite roles={data.roles} onDone={load} />
      {data.invites.length > 0 && (
        <div data-testid="team-invites" className="border border-zinc-200 p-5 mb-6"><p className="font-bold mb-2 text-sm">Waiting to sign up</p>
          {data.invites.map((i) => <p key={i.email} className="flex items-center gap-3 text-sm py-1"><span className="flex-1 break-all">{i.email}</span><span className="chip">{i.role}</span>{data.roles.includes(i.role) && <button aria-label="Cancel invite" data-testid={`invite-cancel-${i.email}`} onClick={() => cancel(i.email)} className="p-1 text-[var(--brand)]"><X size={14} /></button>}</p>)}
        </div>
      )}
      <div className="flex flex-wrap gap-2 mb-3">
        <input data-testid="users-search" placeholder="Search name or email" className={`${inp} flex-1 min-w-[200px]`} value={q} onChange={(e) => setQ(e.target.value)} />
        {[[true, "Team"], [false, "Everyone"]].map(([v, l]) => <button key={l} data-testid={`users-filter-${l.toLowerCase()}`} onClick={() => setTeamOnly(v)} className={`chip px-3 border ${teamOnly === v ? "bg-black text-white border-black" : "border-zinc-300"}`}>{l}</button>)}
      </div>
      <div className="border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm min-w-[520px]">
          <thead className="bg-zinc-50 text-left chip text-zinc-500"><tr><th className="p-3">Name</th><th>Email</th><th className="pr-3">Role</th></tr></thead>
          <tbody>
            {data.users.map((u) => {
              const locked = u.user_id === data.me || !data.roles.includes(u.role);
              return (
                <tr key={u.user_id} data-testid={`user-row-${u.email}`} className="border-t border-zinc-200">
                  <td className="p-3">{u.name}{u.user_id === data.me && <span className="chip text-zinc-400 ml-2">you</span>}</td><td className="text-zinc-600 break-all">{u.email}</td>
                  <td className="pr-3">{locked ? <span className="chip">{u.role}</span> : (
                    <select data-testid={`user-role-${u.email}`} value={u.role} onChange={(e) => setRole(u, e.target.value)} className="bg-white border border-zinc-200 h-9 px-2 text-xs">
                      {data.roles.map((r) => <option key={r} value={r}>{r === "member" ? "customer (remove from team)" : r}</option>)}
                    </select>)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!data.users.length && <p className="p-5 text-sm text-zinc-500">No one matches.</p>}
      </div>
    </div>
  );
}
