import { lazy, Suspense, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Show, UserButton, useAuth } from "@clerk/react";
import { Search, Heart, ShoppingBag, Menu, User, ShieldCheck, Truck } from "lucide-react";
import MobileMenu from "./MobileMenu";
import { isTeam } from "@/lib/roles";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useStore } from "@/lib/store";
import { useCachedGet } from "@/lib/api";
import Logo from "@/components/common/Logo";
import { festOf } from "@/lib/fest";
const SearchDialog = lazy(() => import("./SearchDialog"));


function StoriesMenu({ cols, ink }) {
  return (
    <div className="relative group">
      <Link to="/collections" className={`nav-link block whitespace-nowrap leading-6 text-[12px] xl:text-[13px] font-extrabold uppercase tracking-wider ${ink ? "hdr-ink" : "text-[var(--brand)]"}`}>Stories</Link>
      <div className="menu-pop absolute left-0 top-full pt-4">
        <div className="bg-white text-zinc-900 border-2 border-zinc-900 p-2 w-72 shadow-xl">
          {cols.map((c) => (
            <Link key={c.slug} to={`/collections/${c.slug}`} className="block p-3 hover:bg-zinc-100">
              <p className="font-bold text-sm text-zinc-900">{c.title}</p><p className="text-xs text-zinc-500 line-clamp-1">{c.story}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

const left = (to) => {
  const m = Math.floor((new Date(to) - Date.now()) / 60000);
  return m <= 0 ? null : m >= 1440 ? `${Math.floor(m / 1440)}d` : m >= 60 ? `${Math.floor(m / 60)}h` : `${m}m`;
};

// Small tilted sticker on the bag button while a festival sale is live: "Diwali Sale ends in 2h".
function SaleSticker({ c, sale }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  const t = c?.ends_at && left(c.ends_at);
  if (!t) return null;
  return (
    <span data-testid="bag-sale-sticker" className="pointer-events-none absolute top-[calc(100%-6px)] right-0 rotate-[-3deg] whitespace-nowrap bg-[#FFD60A] text-black text-[9px] leading-none font-extrabold uppercase tracking-wide px-1.5 py-1 shadow-[2px_2px_0_#000] animate-[rise_.4s_ease_both]">
      <span className="hidden sm:inline">{sale} </span>ends in {t}
    </span>
  );
}

export default function Header() {
  const { count, setCartOpen, wish, me, config } = useStore();
  const { isLoaded: authLoaded } = useAuth();
  const drop = config.campaign || config.upcoming;
  const fest = festOf(config);
  const LINKS = config.content.site.nav;
  const loc = useLocation();
  const [search, setSearch] = useState(false);
  const [mob, setMob] = useState(false);
  const cols = useCachedGet("/collections", null, []);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 24);
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const ico = "relative p-2 hdr-ink opacity-80 hover:opacity-100 transition-opacity";
  return (
    <header data-testid="site-header" data-fest-header={fest.key} className={`hdr sticky top-0 z-40 backdrop-blur-xl border-b transition-[background-color,box-shadow,border-color] duration-300 ${scrolled ? `is-scrolled shadow-[0_8px_30px_-12px_rgba(0,0,0,.18)] ${fest.dark ? "border-white/10" : "border-zinc-200"}` : "border-transparent"}`}>
      <div className={`max-w-[1400px] mx-auto px-4 md:px-8 flex items-center gap-3 transition-[height] duration-300 ${scrolled ? "h-14" : "h-16 md:h-[72px]"}`}>
        <Sheet open={mob} onOpenChange={setMob}>
          <SheetTrigger asChild><button data-testid="mobile-menu-btn" aria-label="Menu" className="lg:hidden p-2 hdr-ink"><Menu size={22} /></button></SheetTrigger>
          <SheetContent side="left" className="bg-white w-[86vw] max-w-[360px] overflow-y-auto overscroll-contain px-6 pt-[max(env(safe-area-inset-top),16px)]">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <MobileMenu cols={cols} drop={drop} close={() => setMob(false)} />
          </SheetContent>
        </Sheet>
        <Link to="/" data-testid="header-logo" aria-label="HuHuHu home" className="shrink-0"><Logo eager light={fest.dark} className={`transition-[height] duration-300 ${scrolled ? "h-10" : "h-11 md:h-14"}`} /></Link>
        <div className="hidden lg:flex items-start h-6 shrink-0 ml-5 xl:ml-8 xl:mr-2"><StoriesMenu cols={cols} ink={fest.festive} /></div>
        <nav className="hidden lg:flex flex-1 flex-wrap items-center content-start h-6 gap-x-3 xl:gap-x-5 gap-y-8 min-w-0 overflow-hidden">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} data-testid={`nav-${l.label.toLowerCase().replace(/\s+/g, "-")}`} className={`nav-link whitespace-nowrap leading-6 text-[12px] xl:text-[13px] font-extrabold uppercase tracking-wide xl:tracking-wider hdr-ink opacity-90 hover:opacity-100 ${l.to === loc.pathname + loc.search ? "is-active" : ""}`}>
              {l.label}
            </NavLink>
          ))}
          <NavLink to="/blog" data-testid="nav-journal" className="nav-link hidden 2xl:block whitespace-nowrap leading-6 text-[12px] xl:text-[13px] font-extrabold uppercase tracking-wider hdr-ink opacity-90 hover:opacity-100">Journal</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-0.5">
          {drop && <Link to={`/drops/${drop.slug}`} data-testid="nav-drop" className={`hidden 2xl:inline-block shrink-0 mr-2 whitespace-nowrap text-[12px] xl:text-[13px] font-extrabold uppercase tracking-wider ${fest.festive ? "bg-[var(--hdr-btn)]" : "bg-[var(--brand)]"} text-white px-2.5 py-1 wiggle`}>{drop.name}</Link>}
          <button data-testid="search-open-btn" aria-label="Search" onClick={() => setSearch(true)} className={ico}><Search size={20} /></button>
          <Link to="/track" data-testid="track-link" aria-label="Track order" className={`${ico} hidden sm:block`}><Truck size={20} /></Link>
          <Link to="/wishlist" data-testid="wishlist-link" aria-label="Wishlist" className={ico}>
            <Heart size={20} />
            {wish.length > 0 && <span className="absolute top-0.5 right-0.5 bg-[var(--brand)] text-white text-[10px] font-bold rounded-full h-4 min-w-4 px-1 grid place-items-center">{wish.length}</span>}
          </Link>
          {isTeam(me) && <Link to="/admin" data-testid="admin-link" aria-label="Admin" className="p-2 text-[var(--brand)]"><ShieldCheck size={20} /></Link>}
          <span className="inline-flex items-center min-w-[36px] justify-center">{authLoaded ? <Show when="signed-out"><Link to="/sign-in" data-testid="sign-in-link" aria-label="Sign in" className={ico}><User size={20} /></Link></Show> : <Link to="/sign-in" data-testid="sign-in-link" aria-label="Sign in" className={ico}><User size={20} /></Link>}
          <Show when="signed-in">
            <Link to="/account" data-testid="account-link" className="hidden md:block chip hdr-ink opacity-80 hover:opacity-100 px-2">Orders</Link>
            <div className="flex h-9 items-center px-1"><UserButton /></div>
          </Show></span>
          <button data-testid="cart-drawer-toggle" onClick={() => setCartOpen(true)} className="relative ml-1 btn-dark !bg-[var(--hdr-btn)] h-10 px-3 md:px-4 flex items-center gap-2 text-xs">
            <ShoppingBag size={16} /><span className="hidden sm:inline">Bag</span>
            <SaleSticker c={config.campaign} sale={fest.sale} />
            <span key={count} data-testid="cart-count" className={`bump ${fest.dark || fest.festive ? "bg-white text-black" : "bg-[var(--brand)]"} rounded-full px-2 py-0.5 text-[11px]`}>{count}</span>
          </button>
        </div>
      </div>
      {fest.festive && <div data-testid="fest-ribbon" className="fest-ribbon" aria-hidden="true" />}
      {search && <Suspense fallback={null}><SearchDialog open={search} onOpenChange={setSearch} /></Suspense>}
    </header>
  );
}
