import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { cdn } from "@/lib/format";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { H } from "./Overview";
import ImageInput from "./ImageInput";
import LookPicker from "./LookPicker";

const BLANK = { image: "", post_url: "", handle: "", caption: "", product_slugs: [], sort: 0, active: true };

function Form({ init, onSave }) {
  const [f, setF] = useState(init);
  const set = (k, v) => setF({ ...f, [k]: v });
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(f); }} className="space-y-4">
      <ImageInput testid="ugc-image" multiple={false} value={f.image} onChange={(v) => set("image", v)} />
      <input data-testid="ugc-handle" required value={f.handle} onChange={(e) => set("handle", e.target.value)} placeholder="@customer_handle" className="field" />
      <input data-testid="ugc-url" type="url" pattern="https://(www\.)?instagram\.com/.+" title="Use an instagram.com post link" value={f.post_url} onChange={(e) => set("post_url", e.target.value)} placeholder="https://www.instagram.com/p/..." className="field" />
      <input data-testid="ugc-caption" value={f.caption} onChange={(e) => set("caption", e.target.value)} placeholder="Caption (optional)" className="field" />
      <LookPicker by="slug" title="Products in this post" hint="tapping the post on the site shows these, in this order" value={f.product_slugs} onChange={(v) => set("product_slugs", v)} />
      <div className="flex gap-4 items-center">
        <label className="chip flex items-center gap-2"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} />Show on site</label>
        <label className="chip flex items-center gap-2">Order <input type="number" value={f.sort} onChange={(e) => set("sort", Number(e.target.value))} className="field w-20 h-9" /></label>
      </div>
      <button data-testid="ugc-save-btn" disabled={!f.image} className="btn-red w-full h-12 text-xs">Save post</button>
    </form>
  );
}

export default function InstaFeedAdmin() {
  const api = useAuthedApi();
  const [list, setList] = useState([]);
  const [edit, setEdit] = useState(null);
  const remove = async (p) => {
    if (!window.confirm("Delete this post forever?")) return;
    try { await api("delete", `/admin/ugc/${p.id}`); toast.success("Deleted"); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const load = useCallback(() => api("get", "/admin/ugc").then(setList).catch((e) => toast.error(errMsg(e))), [api]);
  useEffect(() => { load(); }, [load]);
  const save = async (f) => {
    const { id, created_at, ...body } = f; // eslint-disable-line
    try { await api("post", `/admin/ugc${id ? `?pid=${id}` : ""}`, body); toast.success("Post saved"); setEdit(null); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid="admin-ugc">
      <H sub="Pick the best customer posts, tag the products in them, and they show as a shoppable feed on the home page.">Instagram feed</H>
      <button data-testid="ugc-add-btn" onClick={() => setEdit(BLANK)} className="btn-red h-11 px-5 text-xs flex items-center gap-2 mb-6"><Plus size={14} />Add post</button>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {list.map((p) => (
          <div key={p.id} className={`border border-zinc-200 ${p.active ? "" : "opacity-40"}`}>
            <img src={cdn(p.image, 400)} alt="" className="aspect-[3/4] w-full object-cover" />
            <div className="p-3 flex items-center justify-between"><div><p className="font-bold text-sm">{p.handle}</p><p className="text-xs text-zinc-500">{p.product_slugs.length} product{p.product_slugs.length === 1 ? "" : "s"} tagged</p></div>
              <button data-testid={`ugc-edit-${p.id}`} aria-label="Edit" onClick={() => setEdit(p)} className="p-2 hover:text-[var(--brand)]"><Pencil size={14} /></button><button data-testid={`ugc-delete-${p.id}`} aria-label="Delete" onClick={() => remove(p)} className="p-2 hover:text-[var(--brand)]"><Trash2 size={14} /></button></div>
          </div>
        ))}
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="bg-white max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogTitle className="font-display text-2xl uppercase">{edit?.id ? "Edit post" : "New post"}</DialogTitle>
          {edit && <Form init={edit} onSave={save} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
