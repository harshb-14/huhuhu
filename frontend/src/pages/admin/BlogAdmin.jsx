import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import Markdown from "react-markdown";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import { useAuthedApi, errMsg } from "@/lib/api";
import { H } from "./Overview";
import LookPicker from "./LookPicker";
import ImageInput from "./ImageInput";
import { PanelSk } from "@/components/common/Skeleton";

const inp = "w-full bg-white border border-zinc-200 h-10 px-3 text-sm outline-none focus:border-zinc-500";
const BLANK = { title: "", slug: "", excerpt: "", cover: "", body: "", tags: [], author: "HuHuHu Team", status: "draft", seo_title: "", seo_description: "", products: [], collection: "" };
const slugify = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);

function Editor({ post, onDone }) {
  const api = useAuthedApi();
  const [f, setF] = useState(post);
  const [tab, setTab] = useState("write");
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const check = () => {
    const e = {};
    if (f.title.trim().length < 5) e.title = "Give the post a title (5+ characters).";
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug)) e.slug = "Use lowercase words joined by dashes.";
    if (f.excerpt.trim().length < 10) e.excerpt = "Write a 1–2 line summary (10+ characters).";
    if (f.body.trim().length < 50) e.body = "The post needs at least a short paragraph (50+ characters).";
    setErrs(e);
    return !Object.keys(e).length;
  };
  const save = async (status) => {
    if (!check()) return;
    setBusy(true);
    const { id, created_at, updated_at, published_at, ...body } = f;
    try { await (post.id ? api("put", `/admin/posts/${post.id}`, { ...body, status }) : api("post", "/admin/posts", { ...body, status })); toast.success(status === "published" ? "Published" : "Draft saved"); onDone(); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  const Err = ({ k }) => errs[k] ? <p className="text-xs text-[var(--brand)] mt-1">{errs[k]}</p> : null;
  return (
    <div data-testid="post-editor" className="flex flex-col gap-4 max-w-3xl">
      <label className="text-sm">Title<input data-testid="post-title-input" className={inp} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value, slug: post.id ? f.slug : slugify(e.target.value) })} /><Err k="title" /></label>
      <label className="text-sm">Link <span className="text-zinc-500">/blog/{f.slug || "..."}</span><input data-testid="post-slug-input" className={inp} value={f.slug} onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} /><Err k="slug" /></label>
      <label className="text-sm">Summary (shows on cards and Google)<textarea data-testid="post-excerpt-input" className={`${inp} h-20 py-2`} value={f.excerpt} onChange={s("excerpt")} /><Err k="excerpt" /></label>
      <div className="text-sm">Cover image<ImageInput testid="post-cover" multiple={false} value={f.cover || ""} onChange={(v) => setF({ ...f, cover: v || "" })} /></div>
      <div>
        <div className="flex gap-2 mb-2">{["write", "preview"].map((t) => <button key={t} data-testid={`post-tab-${t}`} onClick={() => setTab(t)} className={`chip px-3 py-1.5 border ${tab === t ? "bg-black text-white border-black" : "border-zinc-300"}`}>{t}</button>)}
          <span className="text-xs text-zinc-500 self-center ml-2">## Heading · **bold** · - list · [link](/shop)</span></div>
        {tab === "write" ? <textarea data-testid="post-body-input" className={`${inp} h-96 py-3 font-mono text-[13px] leading-relaxed`} value={f.body} onChange={s("body")} />
          : <div data-testid="post-preview" className="prose-huhu border border-zinc-200 p-5 min-h-[24rem]"><Markdown skipHtml disallowedElements={["img"]}>{f.body}</Markdown></div>}
        <Err k="body" />
      </div>
      <label className="text-sm">Story this guide belongs to (collection link name, e.g. couples; links the story page and this guide both ways)<input data-testid="post-collection-input" className={inp} value={f.collection || ""} onChange={(e) => setF({ ...f, collection: slugify(e.target.value) })} /></label>
      <LookPicker value={f.products || []} onChange={(products) => setF({ ...f, products })} />
      <label className="text-sm">Tags (comma separated)<input data-testid="post-tags-input" className={inp} value={f.tags.join(", ")} onChange={(e) => setF({ ...f, tags: e.target.value.split(",").map((t) => t.trimStart()).slice(0, 8) })} /></label>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm">Google title (optional, 70 max)<input maxLength={70} data-testid="post-seo-title" className={inp} value={f.seo_title} onChange={s("seo_title")} /></label>
        <label className="text-sm">Google description (optional, 170 max)<input maxLength={170} data-testid="post-seo-desc" className={inp} value={f.seo_description} onChange={s("seo_description")} /></label>
      </div>
      <div className="flex flex-wrap gap-3">
        <button data-testid="post-publish-btn" disabled={busy} onClick={() => save("published")} className="btn-red h-11 px-6 text-xs disabled:opacity-60">Publish</button>
        <button data-testid="post-draft-btn" disabled={busy} onClick={() => save("draft")} className="btn-ghost h-11 px-6 text-xs">Save draft</button>
        <button data-testid="post-cancel-btn" onClick={onDone} className="chip px-3 text-zinc-500">Cancel</button>
      </div>
    </div>
  );
}

export default function BlogAdmin() {
  const api = useAuthedApi();
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => api("get", "/admin/posts").then(setList).catch(() => setList([])), [api]);
  useEffect(() => { load(); }, [load]);
  const open = async (id) => { try { setEdit(await api("get", `/admin/posts/${id}`)); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.title}"? It disappears from the store.`)) return;
    try { await api("delete", `/admin/posts/${p.id}`); toast.success("Deleted"); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  if (edit) return <div><H sub="Write in simple formatting; Preview shows exactly how it looks.">{edit.id ? "Edit post" : "New post"}</H><Editor post={{ ...BLANK, ...edit }} onDone={() => { setEdit(null); load(); }} /></div>;
  return (
    <div data-testid="admin-blog">
      <H sub="Style guides and stories that bring people in from Google and AI answers.">Blog</H>
      <button data-testid="post-new-btn" onClick={() => setEdit({})} className="btn-red h-11 px-5 text-xs flex items-center gap-2 mb-6"><Plus size={14} />New post</button>
      {!list ? <PanelSk rows={4} /> : (
        <div className="border border-zinc-200 divide-y divide-zinc-200">
          {list.map((p) => (
            <div key={p.id} data-testid={`admin-post-${p.slug}`} className="flex flex-wrap items-center gap-3 p-4">
              <div className="flex-1 min-w-[200px]"><p className="font-semibold text-sm">{p.title}</p><p className="text-xs text-zinc-500">/blog/{p.slug}</p></div>
              <span className={`chip ${p.status === "published" ? "text-green-700" : "text-zinc-500"}`}>{p.status}</span>
              {p.status === "published" && <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer" aria-label="View" className="p-2"><ExternalLink size={15} /></a>}
              <button data-testid={`post-edit-${p.slug}`} aria-label="Edit" onClick={() => open(p.id)} className="p-2"><Pencil size={15} /></button>
              <button data-testid={`post-delete-${p.slug}`} aria-label="Delete" onClick={() => remove(p)} className="p-2 text-[var(--brand)]"><Trash2 size={15} /></button>
            </div>
          ))}
          {!list.length && <p className="p-6 text-sm text-zinc-500">No posts yet.</p>}
        </div>
      )}
    </div>
  );
}
