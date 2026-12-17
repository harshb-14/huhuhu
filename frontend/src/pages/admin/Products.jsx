import { useEffect, useState, useCallback } from "react";
import { Plus, Pencil, Archive, Factory, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuthedApi, errMsg } from "@/lib/api";
import { cdn, inr, totalStock, vkey } from "@/lib/format";
import { H } from "./Overview";
import ImageInput from "./ImageInput";
import QikinkConfig from "./QikinkConfig";

const TAGS = ["launch", "trending", "meme", "couple", "new"];
const ALL_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const EMPTY = { name: "", category: "hoodies", collections: [], price: 849, mrp: 849, images: [], boys: [], girls: [], video: "", colors: [{ name: "Jet Black", hex: "#111111" }], sizes: ["S", "M", "L", "XL", "XXL"], stock: {}, tags: [], badge: "", story: "", description: "", active: true };

const Field = ({ label, children, className = "" }) => <label className={`block ${className}`}><span className="chip text-zinc-500 block mb-1.5">{label}</span>{children}</label>;
const Pill = ({ on, onClick, children, testid }) => <button type="button" data-testid={testid} onClick={onClick} className={`chip px-3 py-1.5 border ${on ? "bg-zinc-900 text-white border-zinc-900" : "border-zinc-300"}`}>{children}</button>;

function Colors({ f, set }) {
  const upd = (i, k, v) => set("colors", f.colors.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  return (
    <div className="space-y-2">
      {f.colors.map((c, i) => (
        <div key={i} className="flex items-center gap-2">
          <input type="color" aria-label="Colour" value={c.hex} onChange={(e) => upd(i, "hex", e.target.value.toUpperCase())} className="h-9 w-10 border border-zinc-300" />
          <input data-testid={`pf-color-name-${i}`} className="field h-9" value={c.name} onChange={(e) => upd(i, "name", e.target.value)} placeholder="Colour name" />
          <div className="w-44 shrink-0"><ImageInput testid={`pf-color-img-${i}`} multiple={false} value={c.image || ""} onChange={(v) => upd(i, "image", v)} /></div>
          <button type="button" aria-label="Remove colour" disabled={f.colors.length === 1} onClick={() => set("colors", f.colors.filter((_, j) => j !== i))} className="p-2 disabled:opacity-30"><Trash2 size={14} /></button>
        </div>
      ))}
      <button type="button" data-testid="pf-add-color" onClick={() => set("colors", [...f.colors, { name: "", hex: "#FFFFFF" }])} className="chip text-[var(--brand)]">+ Add colour</button>
    </div>
  );
}

function StockGrid({ f, set }) {
  return (
    <div className="overflow-x-auto">
      <table className="text-xs">
        <thead><tr><th className="text-left pr-3">Colour \ Size</th>{f.sizes.map((s) => <th key={s} className="px-1">{s}</th>)}</tr></thead>
        <tbody>{f.colors.filter((c) => c.name).map((c) => (
          <tr key={c.name}><td className="pr-3 py-1 font-semibold whitespace-nowrap">{c.name}</td>
            {f.sizes.map((s) => <td key={s} className="px-1"><input data-testid={`pf-stock-${c.name}-${s}`} type="number" min={0} className="field h-8 w-16 px-2" value={f.stock[vkey(c.name, s)] ?? 0} onChange={(e) => set("stock", { ...f.stock, [vkey(c.name, s)]: e.target.value })} /></td>)}
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}

function ProductForm({ initial, cols, onSave, onClose }) {
  const [f, setF] = useState(initial);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const toggle = (k, v) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);
  const submit = (e) => {
    e.preventDefault();
    if (!f.images.length) return toast.error("Add at least one photo");
    if (f.colors.some((c) => !c.name.trim())) return toast.error("Name every colour");
    const { id, slug, rating, reviews_count, sold, created_at, ...rest } = f; // eslint-disable-line
    onSave({ ...rest, price: Number(f.price), mrp: Number(f.mrp), stock: Object.fromEntries(Object.entries(f.stock).map(([k, v]) => [k, Number(v) || 0])) });
  };
  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-4 max-h-[75vh] overflow-y-auto pr-2">
      <Field label="Product name" className="col-span-2"><input data-testid="pf-name" required className="field" value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
      <Field label="Category"><select data-testid="pf-category" className="field" value={f.category} onChange={(e) => set("category", e.target.value)}><option value="hoodies">Hoodies</option><option value="tees">T-Shirts</option><option value="sweatpants">Sweatpants</option></select></Field>
      <Field label="Badge"><input data-testid="pf-badge" className="field" value={f.badge} onChange={(e) => set("badge", e.target.value)} placeholder="VIRAL DROP" /></Field>
      <Field label="Selling price ₹"><input data-testid="pf-price" type="number" required min={1} className="field" value={f.price} onChange={(e) => set("price", e.target.value)} /></Field>
      <Field label="MRP ₹ (strike-through)"><input data-testid="pf-mrp" type="number" required min={1} className="field" value={f.mrp} onChange={(e) => set("mrp", e.target.value)} /></Field>
      <Field label="Product photos (flat lay / packshot, min 1)" className="col-span-2"><ImageInput testid="pf-images" value={f.images} onChange={(v) => set("images", v)} /></Field>
      <Field label={`Worn by boys: ${f.boys?.length || 0}/2 required (front, back/side)`} className="col-span-2"><ImageInput testid="pf-boys" value={f.boys || []} onChange={(v) => set("boys", v.slice(0, 4))} /></Field>
      <Field label={`Worn by girls: ${f.girls?.length || 0}/2 required (front, back/side)`} className="col-span-2"><ImageInput testid="pf-girls" value={f.girls || []} onChange={(v) => set("girls", v.slice(0, 4))} /></Field>
      <Field label="Video (required): https link to an MP4 / Cloudinary video, 10-20s on-model" className="col-span-2">
        <input data-testid="pf-video" value={f.video || ""} onChange={(e) => set("video", e.target.value.trim())} placeholder="https://res.cloudinary.com/.../video.mp4" className="field w-full" />
        {f.video && !/^https:\/\//.test(f.video) && <p className="text-xs text-red-600 mt-1">Must start with https://</p>}
      </Field>
      <Field label="Collections (stories)" className="col-span-2"><div className="flex flex-wrap gap-2">{cols.map((c) => <Pill key={c.slug} testid={`pf-col-${c.slug}`} on={f.collections.includes(c.slug)} onClick={() => toggle("collections", c.slug)}>{c.title}</Pill>)}</div></Field>
      <Field label="Shelves" className="col-span-2"><div className="flex flex-wrap gap-2">{TAGS.map((t) => <Pill key={t} testid={`pf-tag-${t}`} on={f.tags.includes(t)} onClick={() => toggle("tags", t)}>{t}</Pill>)}</div></Field>
      <Field label="Colours (optional photo per colour)" className="col-span-2"><Colors f={f} set={set} /></Field>
      <Field label="Sizes" className="col-span-2"><div className="flex flex-wrap gap-2">{ALL_SIZES.map((s) => <Pill key={s} testid={`pf-size-${s}`} on={f.sizes.includes(s)} onClick={() => set("sizes", f.sizes.includes(s) ? f.sizes.filter((x) => x !== s) : ALL_SIZES.filter((x) => f.sizes.includes(x) || x === s))}>{s}</Pill>)}</div></Field>
      <Field label="Stock per colour & size" className="col-span-2"><StockGrid f={f} set={set} /></Field>
      <Field label="The story behind this design" className="col-span-2"><textarea data-testid="pf-story" className="field h-20 py-2" value={f.story} onChange={(e) => set("story", e.target.value)} /></Field>
      <Field label="Fabric & fit" className="col-span-2"><textarea data-testid="pf-description" className="field h-16 py-2" value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
      <Field label="Visible in store"><select className="field" value={f.active ? "1" : "0"} onChange={(e) => set("active", e.target.value === "1")}><option value="1">Yes</option><option value="0">No (archived)</option></select></Field>
      <div className="col-span-2 flex justify-end gap-2 pt-2 sticky bottom-0 bg-white py-2">
        <button type="button" onClick={onClose} className="btn-ghost h-11 px-5 text-xs">Cancel</button>
        <button data-testid="pf-save-btn" className="btn-red h-11 px-6 text-xs">Save product</button>
      </div>
    </form>
  );
}

export default function Products() {
  const api = useAuthedApi();
  const [list, setList] = useState([]);
  const [cols, setCols] = useState([]);
  const [edit, setEdit] = useState(null);
  const [qk, setQk] = useState(null);
  const load = useCallback(() => api("get", "/admin/products").then(setList), [api]);
  useEffect(() => { load(); api("get", "/admin/collections").then(setCols); }, [load, api]);
  const save = async (body) => {
    const miss = [!body.images?.length && "1 product photo", (body.boys?.length || 0) < 2 && "2 photos worn by boys", (body.girls?.length || 0) < 2 && "2 photos worn by girls", !/^https:\/\/.+/.test(body.video || "") && "1 video link"].filter(Boolean);
    if (miss.length && !edit?.id) return toast.error(`Add ${miss.join(", ")} before saving`);
    if (miss.length) toast.warning(`Saved, but still missing: ${miss.join(", ")}. Add them so this product converts better.`);
    try { await (edit.id ? api("put", `/admin/products/${edit.id}`, body) : api("post", "/admin/products", body)); toast.success("Product saved"); setEdit(null); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const archive = async (p) => { if (!window.confirm(`Archive ${p.name}? It'll be hidden from the store.`)) return; await api("delete", `/admin/products/${p.id}`); toast("Archived"); load(); };
  const forever = async (p) => {
    if (!window.confirm(`Delete ${p.name} forever?\n\nIt disappears from your catalogue for good. Past orders keep their own record of it.`)) return;
    try { await api("delete", `/admin/products/${p.id}/forever`); toast.success("Deleted"); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div data-testid="admin-products">
      <div className="flex justify-between items-start"><H sub={`${list.filter((p) => p.active !== false).length} live products`}>Products</H>
        <button data-testid="add-product-btn" onClick={() => setEdit(EMPTY)} className="btn-red h-11 px-5 text-xs flex items-center gap-2"><Plus size={14} />Add product</button>
      </div>
      <div className="border border-zinc-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left chip text-zinc-500"><tr><th className="p-3">Product</th><th>Category</th><th>Colours</th><th>Price</th><th>Stock</th><th>Sold</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} data-testid={`admin-product-row-${p.slug}`} className="border-t border-zinc-200">
                <td className="p-3 flex items-center gap-3"><img src={cdn(p.images[0], 80)} alt="" className="h-12 w-10 object-cover" /><span className="font-semibold">{p.name}</span></td>
                <td className="capitalize text-zinc-600">{p.category}</td>
                <td><div className="flex gap-1">{(p.colors || []).map((c) => <span key={c.name} title={c.name} className="h-4 w-4 rounded-full border border-zinc-300" style={{ background: c.hex }} />)}</div></td>
                <td className="font-mono">{inr(p.price)}</td>
                <td className={`font-mono ${totalStock(p) < 15 ? "text-[var(--brand)] font-bold" : ""}`}>{totalStock(p)}</td>
                <td className="font-mono text-zinc-600">{p.sold}</td>
                <td>{p.active === false ? <span className="chip text-zinc-400">Archived</span> : <span className="chip text-green-600">Live</span>}</td>
                <td className="pr-3 whitespace-nowrap">
                  <button data-testid={`qikink-product-${p.slug}`} aria-label="Qikink settings" onClick={() => setQk(p)} className="p-2 hover:text-[var(--brand)]"><Factory size={15} /></button>
                  <button data-testid={`edit-product-${p.slug}`} aria-label="Edit" onClick={() => setEdit({ ...EMPTY, ...p })} className="p-2 hover:text-[var(--brand)]"><Pencil size={15} /></button>
                  {p.active !== false ? <button data-testid={`archive-product-${p.slug}`} aria-label="Archive" onClick={() => archive(p)} className="p-2 hover:text-[var(--brand)]"><Archive size={15} /></button>
                    : <button data-testid={`delete-product-${p.slug}`} aria-label="Delete forever" title="Delete forever" onClick={() => forever(p)} className="p-2 hover:text-[var(--brand)]"><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!qk} onOpenChange={(o) => !o && setQk(null)}>
        <DialogContent className="bg-white max-w-2xl">
          <DialogTitle className="font-display text-2xl uppercase">Qikink · {qk?.name}</DialogTitle>
          {qk && <QikinkConfig product={qk} onClose={() => setQk(null)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="bg-white max-w-3xl">
          <DialogTitle className="font-display text-2xl uppercase">{edit?.id ? "Edit product" : "New product"}</DialogTitle>
          {edit && <ProductForm initial={edit} cols={cols} onSave={save} onClose={() => setEdit(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
