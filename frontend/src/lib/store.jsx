import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@clerk/react";
import { toast } from "sonner";
import { track } from "@/lib/analytics";
import { ecom, itemOf, push } from "@/lib/dl";
import { pub, useAuthedApi, cachedGet } from "@/lib/api";
import { lineKey, stockOf } from "@/lib/format";

const Ctx = createContext(null);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const CONFIG_KEY = "hu_config_v1"; // last store config, so repeat visits paint the real menu/banner instantly
const DEFAULT_CONFIG = { free_ship_at: 999, shipping_fee: 79, razorpay_enabled: false, announcements: [], combos: [], theme: { brand: "#DB1C22", brand_dark: "#B3151A" }, content: { site: { tagline: "", about: "", socials: {}, nav: [], marquee: [], tiles: [] }, faqs: [], policies: [] } };
const EMPTY_QUOTE = { subtotal: 0, combo_discount: 0, combos: [], festival_discount: 0, look_discount: 0, looks: [], look_hint: null, look_percent: 0, discount: 0, coupon_error: "", coupon_unlock: null, shipping: 0, total: 0, hint: null };
const toItems = (cart) => cart.map(({ product_id, color, size, qty }) => ({ product_id, color, size, qty }));

function usePersisted(key, initial) {
  const [v, setV] = useState(() => load(key, initial));
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [key, v]);
  return [v, setV];
}

// Re-price the saved bag from the live catalogue so shoppers never see stale prices.
function useRepricedCart(setCart) {
  useEffect(() => {
    cachedGet("/products", { limit: 200, sort: "popular" }).then((data) => {
      const byId = Object.fromEntries(data.map((p) => [p.id, p]));
      setCart((c) => c.filter((i) => byId[i.product_id] && i.color).map((i) => ({ ...i, price: byId[i.product_id].price, mrp: byId[i.product_id].mrp, category: byId[i.product_id].category })));
    }).catch(() => {});
  }, [setCart]);
}

// Server quote is the single source of truth for combos, coupons and shipping.
function useQuote(cart, couponCode, giftWrap, ref, isSignedIn, api) {
  const [quote, setQuote] = useState(EMPTY_QUOTE);
  const seq = useRef(0);
  useEffect(() => {
    if (!cart.length) return setQuote(EMPTY_QUOTE);
    const id = ++seq.current;
    const t = setTimeout(() => {
      const body = { items: toItems(cart), coupon: couponCode || null, gift_wrap: giftWrap, ref: ref?.code || "" };
      // signed in: the server also checks whether this person may use the code (first order, invite, student)
      (isSignedIn ? api("post", "/cart/quote", body) : pub.post("/cart/quote", body).then((r) => r.data))
        .then((d) => { if (id === seq.current) setQuote(d); }).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [cart, couponCode, giftWrap, ref, isSignedIn, api]);
  return quote;
}

const sizeGroup = (p) => (["tees", "hoodies"].includes(p.category) ? "top" : p.category);

// Signed-in bags are mirrored to the server so abandoned-cart reminders can go out.
function useCartSync(cart, wish, sizes, isSignedIn, api) {
  const contact = useRef({});
  const push = useCallback(() => {  // wishlist rides along so sale alerts can reach signed-in shoppers
    if (isSignedIn) api("post", "/cart/sync", { items: toItems(cart), wishlist: wish.map((w) => w.id).slice(0, 60), sizes, ...contact.current }).catch(() => {});
  }, [cart, wish, sizes, isSignedIn, api]);
  useEffect(() => { const t = setTimeout(push, 1500); return () => clearTimeout(t); }, [push]);
  return useCallback((c) => { contact.current = { ...contact.current, ...c }; push(); }, [push]);
}

export function StoreProvider({ children }) {
  const { isSignedIn } = useAuth();
  const api = useAuthedApi();
  const [cart, setCart] = usePersisted("hu_cart2", []);
  const [wish, setWish] = usePersisted("hu_wish", []);
  const [recent, setRecent] = usePersisted("hu_recent", []);
  const [couponCode, setCouponCode] = usePersisted("hu_coupon", "");
  const [ref, setRef] = usePersisted("hu_ref", null);  // {code, from}: a friend's invite link we landed on
  const [cartOpen, setCartOpen] = useState(false);
  const [config, setConfig] = useState(() => {
    try { return { ...DEFAULT_CONFIG, ...JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}") }; } catch { return DEFAULT_CONFIG; }
  });
  const [configReady, setConfigReady] = useState(() => Boolean(localStorage.getItem(CONFIG_KEY)));  // false only on a first-ever visit
  const [me, setMe] = useState(null);
  useRepricedCart(setCart);
  const [giftWrap, setGiftWrap] = usePersisted("hu_giftwrap", false);
  const [giftNote, setGiftNote] = usePersisted("hu_giftnote", "");
  const [giftCard, setGiftCard] = usePersisted("hu_giftcard", "");
  const quote = useQuote(cart, couponCode, giftWrap, ref, isSignedIn, api);
  const [sizeMem, setSizeMem] = usePersisted("hu_sizes", {});
  const syncContact = useCartSync(cart, wish, sizeMem, isSignedIn, api);
  const sizeFor = useCallback((p) => {  // the shopper's usual size for this kind of piece, if it's in stock
    const s = sizeMem[sizeGroup(p)];
    return s && p.sizes?.includes(s) && stockOf(p, p.colors?.[0]?.name, s) > 0 ? s : undefined;
  }, [sizeMem]);

  useEffect(() => { pub.get("/config").then((r) => { setConfig(r.data); setConfigReady(true); try { localStorage.setItem(CONFIG_KEY, JSON.stringify(r.data)); } catch { /* storage full or blocked */ } }).catch(() => {}); }, []);
  useEffect(() => {
    const s = document.documentElement.style;
    s.setProperty("--brand", config.theme.brand);
    s.setProperty("--brand-dark", config.theme.brand_dark);
    s.setProperty("--accent", config.theme.accent || config.theme.brand);
    document.documentElement.dataset.fest = config.theme.key || "classic";
  }, [config.theme]);
  useEffect(() => {
    if (!isSignedIn) return setMe(null);
    api("get", "/me").then((m) => { setMe(m); if (m?.id && !sessionStorage.getItem("hu_dl_login")) { sessionStorage.setItem("hu_dl_login", "1"); push("login", { method: "phone", user_id: m.id }); } }).catch(() => setMe(null));
  }, [isSignedIn, api]);

  const addToCart = useCallback((p, color, size, qty = 1, open = true) => {
    const image = p.colors?.find((c) => c.name === color)?.image || p.images[0];
    const item = { product_id: p.id, slug: p.slug, name: p.name, image, price: p.price, mrp: p.mrp, category: p.category, color, size, qty };
    track("add_to_cart", { product_id: p.id, value: p.price * qty, item_name: p.name, size, color });
    ecom("add_to_cart", [itemOf(p, { qty, color, size })]);
    setCart((c) => {
      const i = c.findIndex((x) => lineKey(x) === lineKey(item));
      if (i >= 0) return c.map((x, j) => (j === i ? { ...x, qty: Math.min(10, x.qty + qty) } : x));
      return [...c, item];
    });
    setSizeMem((m) => (m[sizeGroup(p)] === size ? m : { ...m, [sizeGroup(p)]: size }));
    if (open) setCartOpen(true);  // the bag opening is the confirmation; a toast here would cover its Checkout button
    else toast.success(`${p.name} added`, { description: `${color} / ${size}` });
  }, [setCart, setSizeMem]);

  // Every removal goes through here so a mis-tap can always be undone (restores the line in its old position).
  const removeFromCart = useCallback((key) => {
    const at = cart.findIndex((x) => lineKey(x) === key);
    if (at < 0) return;
    const item = cart[at];
    track("remove_from_cart", { product_id: item.product_id, value: item.price * item.qty, item_name: item.name });
    ecom("remove_from_cart", [itemOf(item, { qty: item.qty, color: item.color, size: item.size })]);
    setCart((c) => c.filter((x) => lineKey(x) !== key));
    toast(`${item.name} removed`, {
      description: `${item.color} / ${item.size}`,
      duration: 6000,
      position: "top-center",  // the bottom is where the bag's Checkout button sits
      action: { label: "Undo", onClick: () => setCart((c) => (c.some((x) => lineKey(x) === key) ? c : [...c.slice(0, at), item, ...c.slice(at)])) },
    });
  }, [cart, setCart]);
  const updateQty = useCallback((key, qty) =>
    qty <= 0 ? removeFromCart(key) : setCart((c) => c.map((x) => (lineKey(x) === key ? { ...x, qty: Math.min(10, qty) } : x))), [setCart, removeFromCart]);
  const claimCode = useCallback((c) => setCouponCode((cur) => cur || c), [setCouponCode]);
  const clearCart = useCallback(() => { setCart([]); setCouponCode(""); }, [setCart, setCouponCode]);
  const inWish = useCallback((id) => wish.some((w) => w.id === id), [wish]);
  const toggleWish = useCallback((p) => {
    if (wish.some((x) => x.id === p.id)) {
      setWish((w) => w.filter((x) => x.id !== p.id));
      toast("Removed from wishlist", { action: { label: "Undo", onClick: () => setWish((w) => (w.some((x) => x.id === p.id) ? w : [...w, p])) } });
    } else {
      setWish((w) => [...w, p]);
      ecom("add_to_wishlist", [itemOf(p)]);
      toast("Saved to wishlist");
    }
  }, [wish, setWish]);
  const trackView = useCallback((p) => setRecent((r) => [p, ...r.filter((x) => x.id !== p.id)].slice(0, 12)), [setRecent]);

  const count = cart.reduce((a, i) => a + i.qty, 0);
  const subtotal = cart.reduce((a, i) => a + i.price * i.qty, 0);

  const value = useMemo(() => ({
    cart, wish, recent, cartOpen, setCartOpen, addToCart, sizeFor, updateQty, clearCart, toggleWish, inWish, trackView, syncContact,
    count, subtotal, couponCode, setCouponCode, claimCode, ref, setRef, quote, config, configReady, me, giftWrap, setGiftWrap, giftNote, setGiftNote, giftCard, setGiftCard,
    setContent: (content) => setConfig((c) => ({ ...c, content })),
  }), [cart, wish, recent, cartOpen, addToCart, sizeFor, updateQty, clearCart, toggleWish, inWish, trackView, syncContact, count, subtotal, couponCode, setCouponCode, claimCode, ref, setRef, quote, config, configReady, me, giftWrap, setGiftWrap, giftNote, setGiftNote, giftCard, setGiftCard]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
