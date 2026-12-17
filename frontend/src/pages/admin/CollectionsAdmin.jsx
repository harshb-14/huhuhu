import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuthedApi, errMsg } from "@/lib/api";
import { cdn } from "@/lib/format";
import { H } from "./Overview";
import ImageInput from "./ImageInput";

const EMPTY = { title: "", story: "", seo_intro: "", image: "", sort: 10, featured: true, active: true };

export default function CollectionsAdmin() {
  const api = useAuthedApi();
  const [list, setList] = useState([]);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => api("get", "/admin/collections").then(setList), [api]);
  useEffect(() => { load(); }, [load]);
  const save = async (e) => {
    e.preventDefault();
    const { slug, ...body } = edit;
    try { await api("post", `/admin/collections${slug ? `?slug=${slug}` : ""}`, { ...body, sort: Number(body.sort) }); toast.success("Collection saved"); setEdit(null); load(); }
    catch (er) { toast.error(errMsg(er)); }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete the collection “${c.title}” forever?\n\nProducts in it are NOT deleted; they just leave this story.`)) return;
    try { const r = await api("delete", `/admin/collections/${c.slug}`); toast.success(`Deleted. ${r.products_updated} product${r.products_updated === 1 ? "" : "s"} removed from it.`); load(); }
    catch (er) { toast.error(errMsg(er)); }
  };
  const set = (k, v) => setEdit((x) => ({ ...x, [k]: v }));
  return (
    <div data-testid="admin-collections">
      <div className="flex justify-between items-start"><H sub="Each collection is a story. Products join one or more stories.">Collections</H>
        <button data-testid="add-collection-btn" onClick={() => setEdit(EMPTY)} className="btn-red h-11 px-5 text-xs flex items-center gap-2"><Plus size={14} />New collection</button>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((c) => (
          <div key={c.slug} data-testid={`admin-collection-${c.slug}`} className={`border border-zinc-200 flex ${c.active ? "" : "opacity-50"}`}>
            {c.image && <img src={cdn(c.image, 200)} alt="" className="w-24 object-cover" />}
            <div className="p-4 flex-1 min-w-0">
              <div className="flex justify-between gap-2"><p className="font-bold">{c.title}</p><span className="flex gap-3"><button aria-label="Edit" data-testid={`edit-collection-${c.slug}`} onClick={() => setEdit(c)}><Pencil size={14} /></button><button aria-label="Delete" data-testid={`delete-collection-${c.slug}`} onClick={() => remove(c)} className="hover:text-[var(--brand)]"><Trash2 size={14} /></button></span></div>
              <p className="text-xs text-zinc-500 line-clamp-3 mt-1">{c.story}</p>
              <p className="chip text-zinc-400 mt-2">/{c.slug} · order {c.sort}{c.active ? "" : " · hidden"}</p>
            </div>
          </div>
        ))}
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="bg-white max-w-lg">
          <DialogTitle className="font-display text-2xl uppercase">{edit?.slug ? "Edit collection" : "New collection"}</DialogTitle>
          {edit && (
            <form onSubmit={save} className="space-y-3">
              <input data-testid="cf-title" required className="field" placeholder="Title (e.g. Diwali Drop)" value={edit.title} onChange={(e) => set("title", e.target.value)} />
              <textarea data-testid="cf-story" className="field h-24 py-2" placeholder="The story behind this collection" value={edit.story} onChange={(e) => set("story", e.target.value)} />
              <textarea data-testid="cf-seo-intro" maxLength={700} className="field h-24 py-2" placeholder="Search intro (shown under the banner): 2-3 sentences with the words people search, e.g. desi meme t-shirts" value={edit.seo_intro || ""} onChange={(e) => set("seo_intro", e.target.value)} />
              <ImageInput testid="cf-image" multiple={false} value={edit.image} onChange={(v) => set("image", v)} />
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">Display order<input type="number" className="field mt-1" value={edit.sort} onChange={(e) => set("sort", e.target.value)} /></label>
                <label className="text-sm">Visible<select data-testid="cf-active" className="field mt-1" value={edit.active ? "1" : "0"} onChange={(e) => set("active", e.target.value === "1")}><option value="1">Yes</option><option value="0">Hidden</option></select></label>
              </div>
              <button data-testid="cf-save-btn" className="btn-red h-11 w-full text-xs">Save collection</button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
