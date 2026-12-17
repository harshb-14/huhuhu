import { Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { Show, UserButton } from "@clerk/react";
import { LayoutDashboard, Package, ShoppingCart, TicketPercent, Users, ArrowLeft, BookOpen, Palette, Layers, PartyPopper, Instagram, BarChart3, Mail, FileText, Newspaper, Boxes, Shirt, LifeBuoy, Gift } from "lucide-react";
import { isAdmin, isTeam } from "@/lib/roles";
import { useStore } from "@/lib/store";
import Logo from "@/components/common/Logo";
import Overview from "./Overview";
import Products from "./Products";
import Orders from "./Orders";
import Coupons from "./Coupons";
import UsersPage from "./UsersPage";
import CollectionsAdmin from "./CollectionsAdmin";
import ThemeSettings from "./ThemeSettings";
import Combos from "./Combos";
import Analytics, { FunnelStrip } from "./Analytics";
import Campaigns from "./Campaigns";
import InstaFeedAdmin from "./InstaFeedAdmin";
import Emails from "./Emails";
import Tickets from "./Tickets";
import ContentAdmin from "./ContentAdmin";
import BlogAdmin from "./BlogAdmin";
import Stock from "./Stock";
import Outfits from "./Outfits";
import Referrals from "./Referrals";
import { PanelSk } from "@/components/common/Skeleton";

const NAV = [["", "Overview", LayoutDashboard], ["analytics", "Analytics", BarChart3], ["products", "Products", Package], ["stock", "Stock", Boxes, true], ["orders", "Orders", ShoppingCart, true], ["tickets", "Support tickets", LifeBuoy, true], ["emails", "Emails", Mail], ["content", "Site content", FileText], ["blog", "Blog", Newspaper], ["collections", "Collections", BookOpen], ["campaigns", "Festival campaigns", PartyPopper], ["theme", "Theme & Store", Palette], ["instagram", "Instagram feed", Instagram], ["coupons", "Coupons", TicketPercent], ["referrals", "Referrals & students", Gift], ["combos", "Combo offers", Layers], ["outfits", "Full fits", Shirt], ["users", "Team & users", Users]];
const ADMIN_ROUTES = [["", Overview], ["products", Products], ["emails", Emails], ["content", ContentAdmin], ["blog", BlogAdmin], ["coupons", Coupons], ["referrals", Referrals], ["combos", Combos], ["outfits", Outfits], ["analytics", Analytics], ["campaigns", Campaigns], ["instagram", InstaFeedAdmin], ["users", UsersPage], ["collections", CollectionsAdmin], ["theme", ThemeSettings]];

function Shell() {
  const { me } = useStore();
  if (!me) return <PanelSk rows={5} className="p-10" />;
  const full = isAdmin(me);
  const nav = NAV.filter((n) => full || n[3]);
  if (!isTeam(me)) return <div className="p-16 text-center"><p className="font-display text-4xl uppercase">Team only</p><p className="text-zinc-600 mt-3">This area is for the HuHuHu team. Ask the owner to add your email.</p><Link to="/" className="btn-red inline-flex h-11 px-6 items-center mt-6 text-xs">Back to store</Link></div>;
  return (
    <div className="min-h-screen flex bg-white">
      <aside className="w-60 shrink-0 border-r border-zinc-200 p-5 hidden md:flex flex-col">
        <Link to="/" className="w-fit"><Logo className="h-12" /></Link>
        <p className="chip text-zinc-500 mt-6 mb-3">Store admin</p>
        <nav className="flex flex-col gap-1">
          {nav.map(([p, l, I]) => (
            <NavLink key={l} end to={`/admin/${p}`} data-testid={`admin-nav-${p || "overview"}`} className={({ isActive }) => `flex items-center gap-3 px-3 h-10 text-sm font-semibold ${isActive ? "bg-[var(--brand)] text-white" : "text-zinc-600 hover:bg-zinc-100 hover:text-black"}`}>
              <I size={16} />{l}
            </NavLink>
          ))}
        </nav>
        <Link to="/" className="mt-auto flex items-center gap-2 text-sm text-zinc-500 hover:text-black"><ArrowLeft size={14} />View store</Link>
      </aside>
      <div className="flex-1 min-w-0">
        <div className="h-16 border-b border-zinc-200 flex items-center justify-between gap-3 px-4 md:px-6">
          <div className="flex md:hidden gap-4 overflow-x-auto no-scrollbar min-w-0">
            {nav.map(([p, l]) => <NavLink key={l} end to={`/admin/${p}`} data-testid={`admin-mnav-${p || "overview"}`} className={({ isActive }) => `chip shrink-0 py-2 ${isActive ? "text-[var(--brand)]" : "text-zinc-600"}`}>{l}</NavLink>)}
          </div>
          <p className="hidden md:block chip text-zinc-500">Signed in as {me.email}</p>
          <UserButton />
        </div>
        <div className="p-4 sm:p-6 md:p-10">
          {full && <FunnelStrip />}
          <Routes>
            <Route path="orders" element={<Orders />} />
            <Route path="stock" element={<Stock />} />
            <Route path="tickets" element={<Tickets />} />
            {full ? ADMIN_ROUTES.map(([p, C]) => <Route key={p || "index"} index={!p} path={p || undefined} element={<C />} />) : <Route path="*" element={<Navigate to="/admin/orders" replace />} />}
          </Routes>
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  return (
    <div data-testid="admin-dashboard" className="text-zinc-900">
      <Show when="signed-in"><Shell /></Show>
      <Show when="signed-out"><Navigate to="/sign-in?redirect=/admin" replace /></Show>
    </div>
  );
}
