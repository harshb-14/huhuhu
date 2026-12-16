import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Archive } from "lucide-react";
import { useAuthedApi, errMsg } from "@/lib/api";
import { H } from "./Overview";
import LookPicker from "./LookPicker";
import ImageInput from "./ImageInput";

const BLANK = { title: "", slug: "", tagline: "", image: "", products: [], active: true, sort: 0 };

function Form({ init, onSave, onCancel }) {
  const [f, setF] = useState(init);
  const [err, setErr] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const submit = (e) => {
    e.preventDefault();
    if (f.title.trim().length < 3) return setErr("Give the fit a name (3+ letters)");
    if (f.products.length < 2) return setErr("Add a top and a bottom (2–3 pieces)");
    setErr("");
    onSave(f);
  };
  return (
    <form data-testid="outfit-form" onSubmit={submit} className="border border-zinc-200 p-5 flex flex-col gap-3 mb-8">
      <input data-testid="outfit-title" className="field" placeholder="Name, e.g. The Peeking Full Fit" value={f.title} onChange={(e) => set("title", e.target.value)} />
      <input data-testid="outfit-tagline" className="field" placeholder="One line, e.g. Mascot hoodie + mascot sweats" value={f.tagline} onChange={(e) => set("tagline", e.target.value)} />
      <LookPicker max={3} title="Pieces" hint="top first, then bottom" value={f.products} onChange={(v) => set("products", v)} />
      <div><p className="chip text-zinc-500 mb-1.5">Full-body photo of someone wearing the fit (head to toe, portrait)</p><ImageInput testid="outfit-image" multiple={false} value={f.image || ""} onChange={(v) => set("image", v)} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" data-testid="outfit-active" checked={f.active} onChange={(e) => set("active", e.target.checked)} />Show on the home page</label>
      {err && <p data-testid="outfit-error" className="text-sm text-[var(--brand)]">{err}</p>}
      <div className="flex gap-2"><button data-testid="outfit-save" className="btn-red h-11 px-6 text-xs">Save fit</button><button type="button" onClick={onCancel} className="h-11 px-5 border border-zinc-300 text-xs font-bold">Cancel</button></div>
    </form>
  );
}

export default function Outfits() {
  const api = useAuthedApi();
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => api("get", "/admin/outfits").then(setList).catch(() => setList([])), [api]);
  useEffect(() => { load(); }, [load]);
  const save = async (f) => {
    try { await api("post", `/admin/outfits${f.id ? `?oid=${f.id}` : ""}`, { title: f.title, slug: f.slug, tagline: f.tagline, image: f.image || "", products: f.products, active: f.active, sort: f.sort || 0 }); toast.success("Saved"); setEdit(null); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const archive = async (f) => {
    if (!window.confirm(`Archive "${f.title}"? It disappears from the store.`)) return;
    try { await api("delete", `/admin/outfits/${f.id}`); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid="admin-outfits">
      <H sub="Hoodie/tee + sweatpants sets shown in 'Full fits. One tap.' on the home page. The look discount (Theme & Store) applies when every piece is in the bag.">Full fits</H>
      {!edit && <button data-testid="outfit-new" onClick={() => setEdit(BLANK)} className="btn-red h-11 px-5 text-xs flex items-center gap-2 mb-6"><Plus size={14} />New full fit</button>}
      {edit && <Form key={edit.id || "new"} init={edit} onSave={save} onCancel={() => setEdit(null)} />}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {(list || []).map((f) => (
          <div key={f.id} data-testid={`outfit-row-${f.slug}`} className="border border-zinc-200 p-4">
            <p className="font-bold">{f.title}</p>
            <p className="text-xs text-zinc-500">{f.products.length} pieces · {f.active ? "Live" : "Hidden"}</p>
            <div className="flex gap-3 mt-3 text-xs font-bold">
              <button data-testid={`outfit-edit-${f.slug}`} onClick={() => setEdit(f)} className="underline">Edit</button>
              <button data-testid={`outfit-archive-${f.slug}`} onClick={() => archive(f)} className="flex items-center gap-1 text-zinc-500 hover:text-[var(--brand)]"><Archive size={12} />Archive</button>
            </div>
          </div>
        ))}
        {list && !list.length && <p className="text-sm text-zinc-500">No full fits yet.</p>}
      </div>
    </div>
  );
}
