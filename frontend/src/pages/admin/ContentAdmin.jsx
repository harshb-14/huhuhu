import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { useAuthedApi, errMsg } from "@/lib/api";
import { useStore } from "@/lib/store";
import { H } from "./Overview";
import ImageInput from "./ImageInput";
import { PanelSk } from "@/components/common/Skeleton";

const inp = "w-full bg-white border border-zinc-200 h-10 px-3 text-sm outline-none focus:border-zinc-500";
const area = "w-full bg-white border border-zinc-200 p-3 text-sm outline-none focus:border-zinc-500 min-h-[84px]";
const move = (arr, i, d) => { const a = [...arr]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; };

function useSave(key) {
  const api = useAuthedApi();
  const { setContent } = useStore();
  const [busy, setBusy] = useState(false);
  const save = async (body) => {
    setBusy(true);
    try { setContent(await api("put", `/admin/content/${key}`, body)); toast.success("Saved. It's live on the store."); }
    catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  return [busy, save];
}

const SaveBtn = ({ busy, onClick, testid }) => <button data-testid={testid} disabled={busy} onClick={onClick} className="btn-red h-11 px-6 text-xs disabled:opacity-60">{busy ? "Saving..." : "Save"}</button>;

function Lines({ items, set, render, blank, testid, max = 40 }) {
  return (
    <div data-testid={testid} className="flex flex-col gap-3">
      {items.map((it, i) => (
        <div key={i} className="flex gap-2 items-start border border-zinc-200 p-3">
          <div className="flex-1 min-w-0">{render(it, (v) => set(items.map((x, j) => (j === i ? v : x))), i)}</div>
          <div className="flex flex-col gap-1">
            <button aria-label="Move up" disabled={!i} onClick={() => set(move(items, i, -1))} className="p-1 disabled:opacity-30"><ArrowUp size={14} /></button>
            <button aria-label="Move down" disabled={i === items.length - 1} onClick={() => set(move(items, i, 1))} className="p-1 disabled:opacity-30"><ArrowDown size={14} /></button>
            <button aria-label="Remove" data-testid={`${testid}-remove-${i}`} onClick={() => set(items.filter((_, j) => j !== i))} className="p-1 text-[var(--brand)]"><Trash2 size={14} /></button>
          </div>
        </div>
      ))}
      {items.length < max && <button data-testid={`${testid}-add`} onClick={() => set([...items, blank()])} className="btn-ghost h-10 px-4 text-xs w-fit flex items-center gap-2"><Plus size={14} />Add</button>}
    </div>
  );
}

function SiteForm() {
  const { config } = useStore();
  const [f, setF] = useState(config.content.site);
  const [busy, save] = useSave("site");
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <section data-testid="content-site" className="border border-zinc-200 p-6 flex flex-col gap-4">
      <p className="font-bold">Brand, menu & socials</p>
      <label className="text-sm">Tagline<input data-testid="content-tagline" className={inp} value={f.tagline} onChange={s("tagline")} /></label>
      <label className="text-sm">Footer about text<textarea data-testid="content-about" className={area} value={f.about} onChange={s("about")} /></label>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm">Instagram link<input data-testid="content-instagram" placeholder="https://instagram.com/huhuhu" className={inp} value={f.socials.instagram || ""} onChange={(e) => setF({ ...f, socials: { ...f.socials, instagram: e.target.value.trim() } })} /></label>
        <label className="text-sm">LinkedIn link<input data-testid="content-linkedin" placeholder="https://linkedin.com/company/huhuhu" className={inp} value={f.socials.linkedin || ""} onChange={(e) => setF({ ...f, socials: { ...f.socials, linkedin: e.target.value.trim() } })} /></label>
      </div>
      <label className="text-sm">Support hours<input data-testid="content-hours" className={inp} value={f.support_hours} onChange={s("support_hours")} /></label>
      <p className="text-sm font-semibold mt-2">Main menu <span className="font-normal text-zinc-500">(label + link, e.g. /shop?category=hoodies)</span></p>
      <Lines testid="content-nav" max={10} items={f.nav} set={(nav) => setF({ ...f, nav })} blank={() => ({ label: "", to: "/shop" })}
        render={(l, set, i) => <div className="grid grid-cols-2 gap-2"><input data-testid={`content-nav-label-${i}`} className={inp} value={l.label} onChange={(e) => set({ ...l, label: e.target.value })} /><input className={inp} value={l.to} onChange={(e) => set({ ...l, to: e.target.value.trim() })} /></div>} />
      <p className="text-sm font-semibold mt-2">Home page category tiles</p>
      <Lines testid="content-tiles" max={6} items={f.tiles || []} set={(tiles) => setF({ ...f, tiles })} blank={() => ({ title: "", sub: "", to: "/shop", image: "" })}
        render={(c, set, i) => (
          <div className="flex flex-col gap-2">
            <div className="grid sm:grid-cols-3 gap-2">
              <input data-testid={`content-tile-title-${i}`} placeholder="Title" className={inp} value={c.title} onChange={(e) => set({ ...c, title: e.target.value })} />
              <input placeholder="Small line" className={inp} value={c.sub} onChange={(e) => set({ ...c, sub: e.target.value })} />
              <input placeholder="/shop?category=tees" className={inp} value={c.to} onChange={(e) => set({ ...c, to: e.target.value.trim() })} />
            </div>
            <ImageInput testid={`content-tile-image-${i}`} multiple={false} value={c.image || ""} onChange={(v) => set({ ...c, image: v || "" })} />
          </div>
        )} />
      <label className="text-sm">Scrolling meme words <span className="text-zinc-500">(one per line)</span>
        <textarea data-testid="content-marquee" className={area} value={f.marquee.join("\n")} onChange={(e) => setF({ ...f, marquee: e.target.value.split("\n").map((x) => x.trimStart()).filter((x, i, a) => x || i === a.length - 1) })} /></label>
      <SaveBtn testid="content-site-save" busy={busy} onClick={() => save({ ...f, marquee: f.marquee.map((x) => x.trim()).filter(Boolean) })} />
    </section>
  );
}

const QAEdit = (it, set, i, pre) => (
  <div className="flex flex-col gap-2">
    <input data-testid={`${pre}-q-${i}`} placeholder="Question / heading" className={inp} value={it.q} onChange={(e) => set({ ...it, q: e.target.value })} />
    <textarea data-testid={`${pre}-a-${i}`} placeholder="Answer" className={area} value={it.a} onChange={(e) => set({ ...it, a: e.target.value })} />
  </div>
);

function FaqForm() {
  const { config } = useStore();
  const [items, setItems] = useState(config.content.faqs);
  const [busy, save] = useSave("faqs");
  return (
    <section data-testid="content-faqs" className="border border-zinc-200 p-6 flex flex-col gap-4">
      <p className="font-bold">Home page FAQs <span className="font-normal text-zinc-500 text-sm">(also shown to Google as FAQ answers)</span></p>
      <Lines testid="faq" items={items} set={setItems} blank={() => ({ q: "", a: "" })} render={(it, set, i) => QAEdit(it, set, i, "faq")} />
      <SaveBtn testid="content-faqs-save" busy={busy} onClick={() => save({ items })} />
    </section>
  );
}

function PolicyForm() {
  const { config } = useStore();
  const [items, setItems] = useState(config.content.policies);
  const [busy, save] = useSave("policies");
  return (
    <section data-testid="content-policies" className="border border-zinc-200 p-6 flex flex-col gap-4">
      <p className="font-bold">Policy pages <span className="font-normal text-zinc-500 text-sm">(link name becomes /policies/link-name)</span></p>
      <Lines testid="policy" max={12} items={items} set={setItems} blank={() => ({ slug: "", title: "", items: [{ q: "", a: "" }] })}
        render={(p, set, i) => (
          <div className="flex flex-col gap-3">
            <div className="grid sm:grid-cols-2 gap-2">
              <input data-testid={`policy-title-${i}`} placeholder="Page title" className={inp} value={p.title} onChange={(e) => set({ ...p, title: e.target.value })} />
              <input data-testid={`policy-slug-${i}`} placeholder="link-name" className={inp} value={p.slug} onChange={(e) => set({ ...p, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
            </div>
            <Lines testid={`policy-${i}-items`} max={30} items={p.items} set={(its) => set({ ...p, items: its })} blank={() => ({ q: "", a: "" })} render={(it, s2, j) => QAEdit(it, s2, j, `policy-${i}`)} />
          </div>
        )} />
      <SaveBtn testid="content-policies-save" busy={busy} onClick={() => save({ items })} />
    </section>
  );
}

export default function ContentAdmin() {
  const { config } = useStore();
  if (!config.content.site.nav.length) return <PanelSk rows={4} />;
  return (
    <div data-testid="admin-content" className="flex flex-col gap-6 max-w-3xl">
      <H sub="Everything customers read: menu, socials, footer, FAQs and policies. Changes go live as soon as you save.">Site content</H>
      <SiteForm /><FaqForm /><PolicyForm />
    </div>
  );
}
