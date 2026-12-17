import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, Pencil, BarChart3, Archive, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { inr } from "@/lib/format";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { H } from "./Overview";
import ImageInput from "./ImageInput";
import { PanelSk } from "@/components/common/Skeleton";

const local = (iso) => (iso || "").slice(0, 16);
const fmt = (iso) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const STATUS = { live: "bg-green-600 text-white", upcoming: "bg-amber-400 text-black", ended: "bg-zinc-200 text-zinc-600" };
const toBody = (f, isNew) => {
  const { status, forecast, date_needs_check, id, created_at, ...b } = f; // eslint-disable-line
  if (isNew) b.slug = `${f.name}-${local(f.starts_at).slice(0, 4)}`;
  return { ...b, starts_at: local(f.starts_at), ends_at: local(f.ends_at), announcements: (f.announcements || []).filter(Boolean) };
};

function Field({ label, children }) { return <label className="block"><span className="chip text-zinc-500">{label}</span><div className="mt-1">{children}</div></label>; }

function Form({ init, themes, products, onSave }) {
  const [f, setF] = useState({ ...init, starts_at: local(init.starts_at), ends_at: local(init.ends_at) });
  const set = (k, v) => setF({ ...f, [k]: v });
  const tog = (k, v) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(f); }} className="grid grid-cols-2 gap-4">
      {init.date_needs_check && <p className="col-span-2 text-xs bg-amber-50 border border-amber-300 p-2">This festival's date moves every year. Double-check the dates before saving.</p>}
      <Field label="Campaign name"><input data-testid="cf-name" required value={f.name} onChange={(e) => set("name", e.target.value)} className="field" /></Field>
      <Field label="Festival theme"><select data-testid="cf-theme" value={f.theme} onChange={(e) => set("theme", e.target.value)} className="field">{Object.entries(themes).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></Field>
      <Field label="Starts (IST)"><input data-testid="cf-start" type="datetime-local" required value={f.starts_at} onChange={(e) => set("starts_at", e.target.value)} className="field" /></Field>
      <Field label="Ends (IST)"><input data-testid="cf-end" type="datetime-local" required value={f.ends_at} onChange={(e) => set("ends_at", e.target.value)} className="field" /></Field>
      <Field label="Headline"><input data-testid="cf-headline" value={f.headline} onChange={(e) => set("headline", e.target.value)} className="field" /></Field>
      <Field label="Extra % off (auto in bag)"><input data-testid="cf-discount" type="number" min={0} max={70} value={f.discount_percent} onChange={(e) => set("discount_percent", Number(e.target.value))} className="field" /></Field>
      <div className="col-span-2"><Field label="Sub-headline"><input value={f.subheadline} onChange={(e) => set("subheadline", e.target.value)} className="field" /></Field></div>
      <div className="col-span-2"><Field label="Announcement bar (one per line)"><textarea rows={2} value={(f.announcements || []).join("\n")} onChange={(e) => set("announcements", e.target.value.split("\n"))} className="field h-auto py-2" /></Field></div>
      <div className="col-span-2"><Field label="Sale applies to">{["tees", "hoodies", "sweatpants"].map((c) => <label key={c} className="chip inline-flex items-center gap-2 mr-4"><input type="checkbox" checked={f.discount_categories.includes(c)} onChange={() => tog("discount_categories", c)} />{c}</label>)}</Field></div>
      <div className="col-span-2"><Field label="Featured products (drop page + stock meter)">
        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">{products.map((p) => <button type="button" key={p.slug} onClick={() => tog("featured_slugs", p.slug)} className={`chip px-2 py-1 border ${f.featured_slugs.includes(p.slug) ? "bg-black text-white border-black" : "border-zinc-300"}`}>{p.name}</button>)}</div>
      </Field></div>
      <div className="col-span-2"><Field label="Hero image (optional)"><ImageInput testid="cf-hero" multiple={false} value={f.hero_image} onChange={(v) => set("hero_image", v)} /></Field></div>
      <label className="chip flex items-center gap-2"><input type="checkbox" checked={f.early_access} onChange={(e) => set("early_access", e.target.checked)} />Early-access sign-ups</label>
      <label className="chip flex items-center gap-2"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} />Scheduled (on)</label>
      <button data-testid="cf-save-btn" className="col-span-2 btn-red h-12 text-xs">Save campaign</button>
    </form>
  );
}

function Insights({ slug }) {
  const api = useAuthedApi();
  const [d, setD] = useState(null);
  useEffect(() => { api("get", `/admin/campaigns/${slug}/insights`).then(setD).catch((e) => toast.error(errMsg(e))); }, [api, slug]);
  if (!d) return <PanelSk rows={4} />;
  return (
    <div data-testid="campaign-insights" className="space-y-5 text-sm">
      <div className="grid grid-cols-3 gap-3">{[["Early access", d.signups], ["Stock claimed", `${d.meter.pct}%`], ["Pieces left", d.meter.left]].map(([l, v]) => <div key={l} className="border border-zinc-200 p-3"><p className="chip text-zinc-500">{l}</p><p className="font-display text-3xl">{v}</p></div>)}</div>
      <div><p className="font-bold mb-2">Sales by category {d.status === "upcoming" && "(starts soon)"}</p>
        {d.categories.length ? d.categories.map((c) => <p key={c.category} className="flex justify-between border-b border-zinc-100 py-1"><span className="capitalize">{c.category}</span><span className="font-mono">{c.units} pcs · {inr(c.revenue)}</span></p>) : <p className="text-zinc-500">No sales in this window yet.</p>}</div>
      <div><p className="font-bold mb-2">Selling out fastest (at current pace)</p>
        {d.selling_fast.length ? d.selling_fast.map((p) => <p key={p.slug} className="flex justify-between border-b border-zinc-100 py-1"><span>{p.name}</span><span className="font-mono text-[var(--brand)]">{p.left} left · ~{p.hours_to_sellout}h</span></p>) : <p className="text-zinc-500">Shows once orders come in.</p>}</div>
      <div><p className="font-bold mb-2">Demand forecast (past {d.forecast.length ? "sales" : "data"})</p>
        {d.forecast.length ? d.forecast.map((c) => <p key={c.category} className="flex justify-between py-1"><span className="capitalize">{c.category}</span><span className="font-mono">{c.share}% of units</span></p>) : <p className="text-zinc-500">Not enough past orders yet. Stock up on your bestsellers.</p>}</div>
    </div>
  );
}

export default function Campaigns() {
  const api = useAuthedApi();
  const [list, setList] = useState([]);
  const [tpls, setTpls] = useState([]);
  const [themes, setThemes] = useState({});
  const [products, setProducts] = useState([]);
  const [edit, setEdit] = useState(null);
  const [stats, setStats] = useState(null);
  const load = useCallback(() => api("get", "/admin/campaigns").then(setList).catch((e) => toast.error(errMsg(e))), [api]);
  useEffect(() => {
    load();
    api("get", "/admin/campaigns/templates").then(setTpls);
    api("get", "/admin/settings").then((r) => setThemes(r.themes));
    api("get", "/admin/products").then((ps) => setProducts(ps.filter((p) => p.active !== false)));
  }, [load, api]);
  const save = async (f) => {
    const existing = edit?.slug && list.some((c) => c.slug === edit.slug);
    try { await api("post", `/admin/campaigns${existing ? `?slug=${edit.slug}` : ""}`, toBody(f, !existing)); toast.success("Campaign scheduled"); setEdit(null); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const archive = async (c) => { try { await api("delete", `/admin/campaigns/${c.slug}`); toast("Campaign turned off"); load(); } catch (e) { toast.error(errMsg(e)); } };
  const forever = async (c) => {
    if (!window.confirm(`Delete “${c.name}” forever?`)) return;
    try { await api("delete", `/admin/campaigns/${c.slug}/forever`); toast.success("Deleted"); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const used = new Set(list.map((c) => c.slug));
  return (
    <div data-testid="admin-campaigns">
      <H sub="Schedule festival sales once. When a campaign goes live, the whole store switches theme, banner, announcements and prices automatically, then switches back when it ends.">Festival campaigns</H>
      <div className="space-y-2">
        {list.map((c) => (
          <div key={c.slug} data-testid={`campaign-${c.slug}`} className={`flex flex-wrap items-center gap-3 border border-zinc-200 p-3 ${c.active ? "" : "opacity-50"}`}>
            <span className={`chip px-2 py-1 ${STATUS[c.status]}`}>{c.active ? c.status : "off"}</span>
            <span className="h-4 w-4 rounded-full" style={{ background: themes[c.theme]?.brand }} />
            <p className="font-bold flex-1 min-w-[160px]">{c.name}</p>
            <p className="text-xs text-zinc-500">{fmt(c.starts_at)} → {fmt(c.ends_at)}</p>
            <p className="font-mono text-sm">{c.discount_percent ? `${c.discount_percent}% off` : "no discount"}</p>
            <button data-testid={`campaign-insights-${c.slug}`} aria-label="Insights" onClick={() => setStats(c.slug)} className="p-2 hover:text-[var(--brand)]"><BarChart3 size={16} /></button>
            <button data-testid={`campaign-edit-${c.slug}`} aria-label="Edit" onClick={() => setEdit(c)} className="p-2 hover:text-[var(--brand)]"><Pencil size={16} /></button>
            {c.active ? <button data-testid={`campaign-off-${c.slug}`} aria-label="Turn off" onClick={() => archive(c)} className="p-2 hover:text-[var(--brand)]"><Archive size={16} /></button>
              : <button data-testid={`campaign-delete-${c.slug}`} aria-label="Delete forever" title="Delete forever" onClick={() => forever(c)} className="p-2 hover:text-[var(--brand)]"><Trash2 size={16} /></button>}
          </div>
        ))}
      </div>
      <h2 className="font-display text-2xl uppercase mt-10 mb-3">Festival calendar templates</h2>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {tpls.filter((t) => !used.has(t.slug)).map((t) => (
          <div key={t.slug} data-testid={`template-${t.template}`} className="border-2 border-zinc-900 p-4">
            <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: themes[t.theme]?.brand }} /><p className="font-bold">{t.name}</p></div>
            <p className="text-xs text-zinc-500 mt-1">{fmt(t.starts_at)} → {fmt(t.ends_at)} · {t.discount_percent}% off</p>
            {t.forecast.length > 0 && <p className="text-xs mt-2">Likely to sell fastest: <b className="capitalize">{t.forecast[0].category}</b> ({t.forecast[0].share}% of units)</p>}
            <button data-testid={`use-template-${t.template}`} onClick={() => setEdit({ ...t, featured_slugs: [], hero_image: "" })} className="chip mt-3 flex items-center gap-1 text-[var(--brand)] hover:underline"><CalendarPlus size={12} />Use template</button>
          </div>
        ))}
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="bg-white max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogTitle className="font-display text-2xl uppercase">{edit?.name || "Campaign"}</DialogTitle>
          {edit && <Form init={edit} themes={themes} products={products} onSave={save} />}
        </DialogContent>
      </Dialog>
      <Dialog open={!!stats} onOpenChange={(o) => !o && setStats(null)}>
        <DialogContent className="bg-white max-w-lg"><DialogTitle className="font-display text-2xl uppercase">Campaign insights</DialogTitle>{stats && <Insights slug={stats} />}</DialogContent>
      </Dialog>
    </div>
  );
}
