import { Link } from "react-router-dom";
import { Show, SignOutButton } from "@clerk/react";
import { Truck, Heart, User, Package, BookOpen, HelpCircle, Mail, ShieldCheck, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store";
import Socials from "@/components/common/Socials";
import { isTeam } from "@/lib/roles";
import { festOf } from "@/lib/fest";

const Row = ({ to, icon: I, children, close, testid }) => (
  <Link to={to} onClick={close} data-testid={testid} className="flex items-center gap-3 py-3 text-[15px] text-zinc-800 hover:text-[var(--brand)] border-b border-zinc-100">
    <I size={17} className="shrink-0" /><span className="flex-1">{children}</span><ChevronRight size={15} className="text-zinc-400" />
  </Link>
);

// Side menu: shop links, stories, account, help and socials, all driven by admin content.
export default function MobileMenu({ cols, drop, close }) {
  const { config, me, wish } = useStore();
  const { site, policies } = config.content;
  const f = festOf(config);
  return (
    <nav data-testid="mobile-menu" className="flex flex-col min-h-full pb-[max(env(safe-area-inset-bottom),24px)]">
      {f.festive && <div data-testid="mobile-menu-fest" className="fest-skin fest-surface mt-10 -mx-6 px-6 py-4"><p className="font-display text-2xl uppercase leading-none">{f.greet}</p><p className="chip mt-1 opacity-80">{f.sale}</p></div>}
      <div className={`flex flex-col ${f.festive ? "mt-6" : "mt-10"}`}>
        {drop && <Link to={`/drops/${drop.slug}`} onClick={close} data-testid="mobile-nav-drop" className="font-display text-[28px] leading-tight uppercase py-1.5 text-[var(--brand)]">{drop.name}</Link>}
        {site.nav.map((l) => <Link key={l.to} to={l.to} onClick={close} data-testid={`mobile-nav-${l.label.toLowerCase().replace(/\s+/g, "-")}`} className="font-display text-[28px] leading-tight uppercase py-1.5 hover:text-[var(--brand)]">{l.label}</Link>)}
      </div>
      {cols.length > 0 && <>
        <p className="chip text-zinc-500 mt-8 mb-2">Stories</p>
        {cols.map((c) => <Link key={c.slug} to={`/collections/${c.slug}`} onClick={close} className="py-2 text-zinc-700 hover:text-black">{c.title}</Link>)}
      </>}
      <p className="chip text-zinc-500 mt-8 mb-1">Account</p>
      <Show when="signed-out"><Row to="/sign-in" icon={User} close={close} testid="mobile-sign-in">Sign in / Create account</Row></Show>
      <Show when="signed-in"><Row to="/account" icon={Package} close={close} testid="mobile-orders">My orders & invoices</Row></Show>
      <Row to="/wishlist" icon={Heart} close={close} testid="mobile-wishlist">Wishlist{wish.length ? ` (${wish.length})` : ""}</Row>
      <Row to="/track" icon={Truck} close={close} testid="mobile-track">Track order</Row>
      {isTeam(me) && <Row to="/admin" icon={ShieldCheck} close={close} testid="mobile-admin">Admin</Row>}
      <p className="chip text-zinc-500 mt-8 mb-1">Help</p>
      <Row to="/blog" icon={BookOpen} close={close} testid="mobile-blog">Journal & style guides</Row>
      {policies.slice(0, 2).map((p) => <Row key={p.slug} to={`/policies/${p.slug}`} icon={HelpCircle} close={close}>{p.title}</Row>)}
      {policies.some((p) => p.slug === "contact") && <Row to="/policies/contact" icon={Mail} close={close} testid="mobile-contact">Contact us</Row>}
      <div className="mt-8">
        <Socials testid="mobile-socials" />
        {config.support_email && <a href={`mailto:${config.support_email}`} className="block mt-4 text-sm text-zinc-600 break-all">{config.support_email}</a>}
        {site.support_hours && <p className="text-xs text-zinc-500 mt-1">Support: {site.support_hours}</p>}
        <Show when="signed-in"><SignOutButton><button data-testid="mobile-sign-out" className="chip mt-6 text-zinc-500 hover:text-black">Sign out</button></SignOutButton></Show>
      </div>
    </nav>
  );
}
