import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { H } from "./Overview";
import ImageInput from "./ImageInput";
import { PanelSk } from "@/components/common/Skeleton";

const L = ({ label, children, className = "" }) => <label className={`block ${className}`}><span className="chip text-zinc-500 block mb-1.5">{label}</span>{children}</label>;

export default function ThemeSettings() {
  const api = useAuthedApi();
  const [s, setS] = useState(null);
  const [themes, setThemes] = useState({});
  useEffect(() => { api("get", "/admin/settings").then((r) => { setS(r.settings); setThemes(r.themes); }); }, [api]);
  if (!s) return <PanelSk rows={4} />;
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const save = async (e) => {
    e.preventDefault();
    const { id, seed_version, _id, ...body } = s; // eslint-disable-line
    try {
      await api("put", "/admin/settings", { ...body, free_ship_at: Number(body.free_ship_at), shipping_fee: Number(body.shipping_fee), look_discount_percent: Number(body.look_discount_percent ?? 10), festive_wrap_price: Number(body.festive_wrap_price ?? 79), announcements: body.announcements.filter(Boolean) });
      const t = themes[body.theme];
      document.documentElement.style.setProperty("--brand", t.brand);
      document.documentElement.style.setProperty("--brand-dark", t.brand_dark);
      document.documentElement.dataset.fest = body.theme;
      toast.success("Store updated and live.");
    } catch (er) { toast.error(errMsg(er)); }
  };
  return (
    <form data-testid="admin-theme" onSubmit={save} className="max-w-4xl space-y-8">
      <H sub="Switch festival themes, edit the homepage and store details">Theme & Store</H>
      <div>
        <p className="font-bold">Festival theme</p>
        <p className="text-xs text-zinc-500 mb-3">Re-skins the whole store: header, announcement bar, sale banners, product tags, bag and festive decorations. A live campaign switches this automatically.</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(themes).map(([k, t]) => (
            <button type="button" key={k} data-testid={`theme-${k}`} onClick={() => set("theme", k)} className={`border-2 p-4 text-left ${s.theme === k ? "border-zinc-900" : "border-zinc-200"}`}>
              <span className="block h-8 w-full mb-3" style={{ background: t.brand }} />
              <span className="font-bold text-sm">{t.label}</span>{t.badge && <span className="block chip text-zinc-500 mt-1">{t.badge}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <L label="Hero headline"><input data-testid="set-hero-title" className="field" value={s.hero_title} onChange={(e) => set("hero_title", e.target.value)} /></L>
        <L label="Hero sub-line"><input data-testid="set-hero-subtitle" className="field" value={s.hero_subtitle} onChange={(e) => set("hero_subtitle", e.target.value)} /></L>
        <L label="Hero photo" className="md:col-span-2"><ImageInput testid="set-hero-image" multiple={false} value={s.hero_image} onChange={(v) => set("hero_image", v)} /></L>
        <L label="Announcement bar (one per line)" className="md:col-span-2"><textarea data-testid="set-announcements" className="field h-24 py-2" value={s.announcements.join("\n")} onChange={(e) => set("announcements", e.target.value.split("\n"))} /></L>
        <L label="Free shipping above ₹"><input type="number" className="field" value={s.free_ship_at} onChange={(e) => set("free_ship_at", e.target.value)} /></L>
        <L label="Shipping fee below that ₹"><input type="number" className="field" value={s.shipping_fee} onChange={(e) => set("shipping_fee", e.target.value)} /></L>
        <L label="Complete-the-look discount % (0 = off)"><input data-testid="look-discount-input" type="number" min="0" max="30" className="field" value={s.look_discount_percent ?? 10} onChange={(e) => set("look_discount_percent", e.target.value)} /></L>
        <L label="Festive gift wrap + card ₹ (during live sales)"><input data-testid="festive-wrap-input" type="number" min="0" className="field" value={s.festive_wrap_price ?? 79} onChange={(e) => set("festive_wrap_price", e.target.value)} /></L>
        <L label="Google Tag Manager ID (e.g. GTM-ABC1234)"><input data-testid="set-gtm" className="field" value={s.gtm_id || ""} onChange={(e) => set("gtm_id", e.target.value.trim().toUpperCase())} placeholder="GTM-XXXXXXX" />{s.gtm_id && !/^GTM-[A-Z0-9]{4,10}$/.test(s.gtm_id) && <span className="text-xs text-red-600">Format: GTM- followed by 4-10 letters/numbers</span>}</L>
        <L label="WhatsApp support number (10 digits)"><input data-testid="set-whatsapp" className="field" inputMode="numeric" value={s.whatsapp_number} onChange={(e) => set("whatsapp_number", e.target.value.replace(/\D/g, ""))} /></L>
        <L label="Support email"><input className="field" value={s.support_email} onChange={(e) => set("support_email", e.target.value)} /></L>
        <L label="GSTIN (shown on invoices)"><input data-testid="gstin-input" className="field uppercase" value={s.gstin} onChange={(e) => set("gstin", e.target.value)} /></L>
        <L label="Registered business address"><input data-testid="business-address-input" className="field" value={s.business_address} onChange={(e) => set("business_address", e.target.value)} /></L>
        <L label="Legal business name (seller)"><input data-testid="legal-name-input" className="field" value={s.legal_name || ""} onChange={(e) => set("legal_name", e.target.value)} /></L>
        <L label="Grievance Officer name"><input data-testid="grievance-name-input" className="field" value={s.grievance_name || ""} onChange={(e) => set("grievance_name", e.target.value)} /></L>
        <L label="Grievance Officer email"><input data-testid="grievance-email-input" type="email" className="field" value={s.grievance_email || ""} onChange={(e) => set("grievance_email", e.target.value)} /></L>
        <L label="Grievance Officer phone"><input data-testid="grievance-phone-input" className="field" value={s.grievance_phone || ""} onChange={(e) => set("grievance_phone", e.target.value)} /></L>
      </div>
      <button data-testid="settings-save-btn" className="btn-red h-12 px-8 text-xs">Save & publish</button>
    </form>
  );
}
