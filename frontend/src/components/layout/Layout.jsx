import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import AnnouncementBar from "./AnnouncementBar";
import Header from "./Header";
import Footer from "./Footer";
import WhatsAppButton from "./WhatsAppButton";
import SocialProof from "@/components/common/SocialProof";
import { usePresence } from "@/lib/proof";
import { ecom, cartItems } from "@/lib/dl";
import { track, captureEmailClick } from "@/lib/analytics";
import { pub } from "@/lib/api";
import { useStore } from "@/lib/store";
import { festOf } from "@/lib/fest";
import ErrorBoundary from "@/components/common/ErrorBoundary";
import BootGate from "@/components/common/BootGate";
import { lazy, Suspense, useEffect, useState } from "react";

// Off the first paint: the bag and the welcome popup load once the page is idle (or the bag is opened).
const loadCart = () => import("@/components/cart/CartDrawer");
const CartDrawer = lazy(loadCart);
const WelcomeOffer = lazy(() => import("@/components/common/WelcomeOffer"));

function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const go = () => { loadCart(); setIdle(true); };
    const id = window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200);
    return () => (window.cancelIdleCallback ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);
  return idle;
}

// Festive strip under the header on every page (except home, which has its own festive hero).
function FestStrip({ home }) {
  const { config } = useStore();
  const f = festOf(config);
  if (!f.festive || home) return null;
  const c = f.drop;
  return (
    <Link to={c ? `/drops/${c.slug}` : "/shop?tag=trending"} data-testid="fest-strip" className="fest-skin fest-surface block h-10">
      <div className="max-w-[1400px] mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-3 chip">
        <span className="truncate">{f.greet} · {f.sale}{config.campaign?.discount_percent ? ` · extra ${config.campaign.discount_percent}% off in bag` : ""}</span>
        <span className="shrink-0 underline">Shop now</span>
      </div>
    </Link>
  );
}

// Email links like /?code=WELCOME100&bag=open put the code in the bag and open it.
function useBagLink() {
  const { search, pathname } = useLocation();
  const nav = useNavigate();
  const { setCouponCode, setCartOpen, count } = useStore();
  useEffect(() => {
    const sp = new URLSearchParams(search);
    const code = (sp.get("code") || "").toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return;
    setCouponCode(code);
    if (sp.get("bag") === "open") setCartOpen(true);
    toast.success(count ? `${code} is applied in your bag` : `${code} is in your bag. Add a design to use it.`);
    sp.delete("code"); sp.delete("bag");
    nav({ pathname, search: sp.toString() }, { replace: true });
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
}

// A friend's invite link (/?ref=HUXXXXXX): check it's real, remember who sent it, put their ₹100 in the bag.
function useRefLink() {
  const { search, pathname } = useLocation();
  const nav = useNavigate();
  const { setCouponCode, setRef } = useStore();
  useEffect(() => {
    const sp = new URLSearchParams(search);
    const code = (sp.get("ref") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) return;
    sp.delete("ref");
    nav({ pathname, search: sp.toString() }, { replace: true });
    pub.get("/referral/check", { params: { code } }).then(({ data }) => {
      if (!data.valid) return;
      setRef({ code: data.code, from: data.from });
      setCouponCode("FRIEND100");
      toast.success(`${data.from} sent you ₹${data.perk} off your first order above ₹${data.min}`);
    }).catch(() => {});
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function Layout() {
  const { pathname } = useLocation();
  usePresence(null);
  useBagLink();
  useRefLink();
  const { config, cartOpen, cart } = useStore();
  const idle = useIdle();
  useEffect(() => { captureEmailClick((tid) => pub.post("/e/click", { tid }).catch(() => {})); }, [pathname]);
  useEffect(() => { track("page_view", { page_path: pathname }); }, [pathname]);
  useEffect(() => { if (cartOpen && cart.length) ecom("view_cart", cartItems(cart)); }, [cartOpen]); // eslint-disable-line
  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900 [overflow-x:clip]">
      <BootGate />
      <aside aria-label="Store announcements"><AnnouncementBar /></aside>
      <Header />
      <aside aria-label="Current sale"><FestStrip home={pathname === "/"} /></aside>
      <main key={pathname} className="flex-1 page-in"><ErrorBoundary><Outlet /></ErrorBoundary></main>
      <Footer />
      {/^\/(fit-builder|product\/)/.test(pathname) && <div aria-hidden="true" className="h-24 md:hidden" />}
      {(idle || cartOpen) && <Suspense fallback={null}><CartDrawer /></Suspense>}
      <SocialProof />
      <WhatsAppButton />
      {idle && <Suspense fallback={null}><WelcomeOffer /></Suspense>}
    </div>
  );
}
