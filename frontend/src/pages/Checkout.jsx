import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, Link } from "react-router-dom";
import { Show, useUser } from "@clerk/react";
import { Lock, Smartphone, ShieldCheck, RotateCcw, LifeBuoy } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { useAuthedApi, errMsg, pub } from "@/lib/api";
import { inr } from "@/lib/format";
import PaymentLogos from "@/components/common/PaymentLogos";
import Totals from "@/components/cart/Totals";
import ComboNudge from "@/components/cart/ComboNudge";
import GiftWrap from "@/components/cart/GiftWrap";
import { track } from "@/lib/analytics";
import { ecom, cartItems } from "@/lib/dl";
import { emailRef } from "@/lib/analytics";
import Seo from "@/components/common/Seo";
import { Req, ReqNote } from "@/components/common/Field";

const validate = (a) => {
  const e = {};
  if (a.name.trim().length < 2) e.name = "Who's receiving it? Add a full name";
  if (!/^[6-9]\d{9}$/.test(a.phone)) e.phone = "10-digit Indian mobile, starting 6-9";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email)) e.email = "We need a valid email for your receipt";
  if (a.line1.trim().length < 5) e.line1 = "Add house no. and street so the courier finds you";
  if (a.city.trim().length < 2) e.city = "City, please";
  if (!STATES.includes(a.state)) e.state = "Pick your state";
  if (!/^[1-9]\d{5}$/.test(a.pincode)) e.pincode = "6-digit pincode";
  return e;
};

const STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];
const ALIAS = { "andaman & nicobar islands": "Andaman and Nicobar Islands", "jammu & kashmir": "Jammu and Kashmir", "dadra & nagar haveli": "Dadra and Nagar Haveli and Daman and Diu", "daman & diu": "Dadra and Nagar Haveli and Daman and Diu", "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu", orissa: "Odisha", pondicherry: "Puducherry", uttaranchal: "Uttarakhand" };
const stateFrom = (raw) => { const k = String(raw || "").trim().toLowerCase().replace(/\s+/g, " "); return STATES.find((x) => x.toLowerCase() === k) || ALIAS[k] || ""; };
const AUTOFILL = { name: "name", phone: "tel-national", email: "email", line1: "address-line1", line2: "address-line2", city: "address-level2", state: "address-level1", pincode: "postal-code" };
const FIELDS = [["name", "Full name", "col-span-2"], ["phone", "10-digit mobile (for the courier)", ""], ["email", "Email (receipt + tracking)", ""], ["line1", "House no, street", "col-span-2"], ["line2", "Landmark (optional)", "col-span-2"], ["pincode", "Pincode", ""], ["city", "City", ""], ["state", "State", "col-span-2"]];

const loadRzp = () => new Promise((res) => {
  if (window.Razorpay) return res(true);
  const s = document.createElement("script");
  s.src = "https://checkout.razorpay.com/v1/checkout.js";
  s.onload = () => res(true); s.onerror = () => res(false);
  document.body.appendChild(s);
});

function Summary() {
  const { cart, couponCode } = useStore();
  return (
    <div className="bg-zinc-50 border border-zinc-200 p-6 md:p-8 lg:sticky lg:top-24">
      <p className="font-display text-2xl uppercase mb-5">Order summary</p>
      <div className="space-y-4 max-h-72 overflow-y-auto pt-3 pr-2 -mt-3">
        {cart.map((i) => (
          <div key={i.product_id + i.color + i.size} className="flex gap-3">
            <div className="relative"><img src={i.image} alt="" className="h-16 w-14 object-cover" /><span className="absolute -top-2 -right-2 bg-[var(--brand)] text-white text-[10px] font-bold h-5 w-5 rounded-full grid place-items-center">{i.qty}</span></div>
            <div className="flex-1 min-w-0 text-sm"><p className="font-semibold leading-tight break-words">{i.name}</p><p className="chip text-zinc-500 mt-1">{i.color} / {i.size}</p></div>
            <span className="font-mono text-sm shrink-0">{inr(i.price * i.qty)}</span>
          </div>
        ))}
      </div>
      <div className="-mx-6 md:-mx-8 mt-6"><ComboNudge /></div>
      <div className="border-t border-zinc-200 mt-6 pt-4"><Totals big /></div>
      {!couponCode && <p className="text-xs text-zinc-500 mt-4">Got a code? Apply it in your bag. Try <b className="text-black">WELCOME100</b>.</p>}
    </div>
  );
}

function CheckoutForm() {
  const { cart, couponCode, ref, clearCart, config, quote, syncContact, giftWrap, giftNote, setGiftWrap, setGiftNote, giftCard } = useStore();
  const { user } = useUser();
  const api = useAuthedApi();
  const nav = useNavigate();
  const [addr, setAddr] = useState(() => { const a = JSON.parse(localStorage.getItem("hu_addr") || "null"); return a ? { ...a, state: STATES.find((x) => x.toLowerCase() === String(a.state || "").trim().toLowerCase()) || "" } : { name: user?.fullName || "", phone: (user?.primaryPhoneNumber?.phoneNumber || "").replace(/\D/g, "").slice(-10), email: user?.primaryEmailAddress?.emailAddress || "", line1: "", line2: "", city: "", state: "", pincode: "" }; });
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState(null);  // pincode lookup: null | "loading" | {city, state} | "none"
  const cityTyped = useRef(!!addr.city);  // once the customer types their own city we never overwrite it
  const [errors, setErrors] = useState({});
  const [optIn, setOptIn] = useState(true);  // pre-ticked by the store owner's decision; the customer can untick it
  // Free India Post lookup: a valid pincode fills in city and state.
  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(addr.pincode)) { setPin(null); return; }
    let live = true; setPin("loading");
    pub.get(`/pincode/${addr.pincode}`).then(({ data }) => {
      if (!live) return;
      const state = stateFrom(data.state);
      if (!data.found) return setPin("none");
      setPin({ city: data.city, state });
      setAddr((a) => ({ ...a, state: state || a.state, city: cityTyped.current && a.city.trim() ? a.city : data.city }));
      setErrors((x) => ({ ...x, city: undefined, state: undefined }));
    }).catch(() => live && setPin("none"));
    return () => { live = false; };
  }, [addr.pincode]);
  const ready = config.razorpay_enabled;
  const sent = useRef(false);
  useEffect(() => { if (!sent.current && quote.total > 0) { sent.current = true; track("begin_checkout", { value: quote.total }); ecom("begin_checkout", cartItems(cart), { value: quote.total, ...(couponCode ? { coupon: couponCode } : {}) }); } }, [quote.total]); // eslint-disable-line
  const shipSent = useRef(false);
  useEffect(() => { if (pin?.city && !shipSent.current) { shipSent.current = true; ecom("add_shipping_info", cartItems(cart), { value: quote.total, shipping_tier: "Standard" }); } }, [pin]); // eslint-disable-line
  useEffect(() => {
    if (!/^[6-9]\d{9}$/.test(addr.phone)) return;
    const t = setTimeout(() => syncContact({ phone: addr.phone, email: addr.email, name: addr.name }), 800);
    return () => clearTimeout(t);
  }, [addr.phone, addr.email, addr.name]); // eslint-disable-line

  if (!cart.length) return <div className="py-24 text-center"><p className="font-marker text-3xl text-[var(--brand)]">your bag is empty</p><Link to="/shop" className="btn-red inline-flex h-12 px-6 items-center mt-6 text-sm">Go shopping</Link></div>;

  const place = async (e) => {
    e.preventDefault();
    const errs = validate(addr);
    setErrors(errs);
    if (Object.keys(errs).length) { document.querySelector(`[data-testid="address-${Object.keys(errs)[0]}"]`)?.focus(); return; }
    setBusy(true);
    localStorage.setItem("hu_addr", JSON.stringify(addr));
    try {
      const res = await api("post", "/orders", { items: cart.map(({ product_id, color, size, qty }) => ({ product_id, color, size, qty })), address: addr, coupon: couponCode || null, ref: ref?.code || "", payment_method: "razorpay", gift_wrap: giftWrap, gift_note: giftWrap ? giftNote : "", gift_card: giftWrap && config.campaign ? giftCard : "", marketing: optIn, email_ref: emailRef() });
      if (!(await loadRzp())) throw new Error("Couldn't load payment window");
      const rzp = new window.Razorpay({
        key: res.razorpay.key_id, amount: res.razorpay.amount, currency: "INR", order_id: res.razorpay.order_id,
        name: "HuHuHu", description: `Order ${res.order.order_number}`, theme: { color: config.theme.brand },
        prefill: { name: addr.name, contact: addr.phone, email: user?.primaryEmailAddress?.emailAddress },
        handler: async (r) => {
          try { await api("post", `/orders/${res.order.id}/verify`, r); track("purchase", { value: res.order.total, transaction_id: res.order.order_number }); clearCart(); setGiftWrap(false); setGiftNote(""); nav(`/order/${res.order.id}`); }
          catch { clearCart(); toast.warning("We got your payment and are confirming it. You'll get an email shortly. Check My orders in a minute.", { duration: 9000 }); nav("/account"); }
        },
        modal: { ondismiss: () => { setBusy(false); toast("Payment cancelled. Your bag is still here."); } },
      });
      ecom("add_payment_info", cartItems(cart), { value: res.order.total, payment_type: "Razorpay" });
      rzp.open();
    } catch (er) { toast.error(er.response ? errMsg(er) : er.message); setBusy(false); }
  };

  return (
    <form onSubmit={place} noValidate className="space-y-10">
      <div>
        <p className="font-display text-2xl uppercase mb-5"><span className="text-[var(--brand)]">01</span> Where's it going?</p>
        <ReqNote className="-mt-3 mb-4" />
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map(([k, label, span]) => (
            <div key={k} className={span}>
              <label htmlFor={`addr-${k}`} className="chip text-zinc-500 block mb-1">{label}{k !== "line2" && <Req />}</label>
              {k === "state" ? (
                <select id="addr-state" data-testid="address-state" name="state" autoComplete="address-level1" aria-invalid={!!errors.state} value={addr.state}
                  onChange={(e) => { setAddr({ ...addr, state: e.target.value }); if (errors.state) setErrors({ ...errors, state: undefined }); }}
                  className={`field h-12 w-full ${addr.state ? "" : "text-zinc-400"} ${errors.state ? "border-red-500" : ""}`}>
                  <option value="">State</option>
                  {STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              ) : <input id={`addr-${k}`} data-testid={`address-${k}`} name={k} autoComplete={AUTOFILL[k]} enterKeyHint={k === "pincode" ? "done" : "next"} aria-invalid={!!errors[k]} type={k === "email" ? "email" : "text"} inputMode={k === "phone" || k === "pincode" ? "numeric" : undefined}
                maxLength={k === "phone" ? 10 : k === "pincode" ? 6 : 120} value={addr[k]} placeholder={label}
                onChange={(e) => { if (k === "city") cityTyped.current = !!e.target.value.trim(); setAddr({ ...addr, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }); }}
                onBlur={() => { const m = validate(addr)[k]; setErrors((x) => ({ ...x, [k]: m })); }}
                className={`field h-12 w-full ${errors[k] ? "border-red-500 focus:border-red-600" : ""}`} />}
              {k === "pincode" && !errors.pincode && pin && <p data-testid="pincode-hint" className={`text-xs mt-1 ${pin === "none" ? "text-zinc-500" : "text-green-700"}`}>{pin === "loading" ? "Finding your city…" : pin === "none" ? "Couldn't look this up. Type your city and pick your state." : `✓ ${pin.city}${pin.state ? `, ${pin.state}` : ""}`}</p>}
              {errors[k] && <p data-testid={`error-${k}`} className="text-xs text-red-600 mt-1">{errors[k]}</p>}
            </div>
          ))}
        </div>
      </div>
      <div><GiftWrap /></div>
      <label data-testid="checkout-marketing-optin" className="flex items-start gap-3 text-sm text-zinc-700 cursor-pointer">
        <input data-testid="checkout-marketing-checkbox" type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5" />
        <span>Send me drops and offers by email. <span className="text-zinc-500">Order updates come either way. Unsubscribe any time.</span></span>
      </label>
      <div>
        <p className="font-display text-2xl uppercase mb-5"><span className="text-[var(--brand)]">02</span> How you paying?</p>
        <div data-testid="payment-razorpay" className={`border-2 p-5 ${ready ? "border-[var(--brand)] bg-[var(--brand)]/5" : "border-zinc-200"}`}>
          <div className="flex items-center gap-4">
            <Smartphone size={22} className="text-zinc-800" />
            <div className="flex-1"><p className="font-bold">UPI · Cards · Netbanking · Wallets</p><p className="text-xs text-zinc-500">Pay in 2 taps with GPay, PhonePe or Paytm. Encrypted by Razorpay.</p></div>
            <ShieldCheck size={20} className="text-green-600" />
          </div>
          <PaymentLogos className="mt-4" />
          {!ready && <p data-testid="payments-setup-note" className="text-xs text-[var(--brand)] font-semibold mt-3">Online payments are being switched on. Your bag is saved, please check back shortly.</p>}
        </div>
      </div>
      <div>
        <button data-testid="place-order-btn" disabled={busy || !ready} className="btn-red w-full h-16 text-sm flex items-center justify-center gap-2 disabled:opacity-50">
          <Lock size={16} />{busy ? "Opening secure payment..." : `Pay securely · ${inr(quote.total)}`}
        </button>
        <p className="text-center text-xs text-zinc-600 mt-3 flex items-center justify-center gap-1.5"><Lock size={12} aria-hidden="true" />Paid in Razorpay's secure window. We never see your card, PIN or OTP.</p>
      </div>
      <ul data-testid="pay-assurance" className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-zinc-600 border-t border-zinc-200 pt-5">
        <li className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-green-700" aria-hidden="true" />Receipt sent to your email</li>
        <li className="flex items-center gap-1.5"><RotateCcw size={14} className="text-green-700" aria-hidden="true" /><Link to="/policies/returns" target="_blank" className="underline hover:text-[var(--brand)]">Easy exchange</Link></li>
        <li className="flex items-center gap-1.5"><LifeBuoy size={14} className="text-green-700" aria-hidden="true" /><Link to="/support" target="_blank" className="underline hover:text-[var(--brand)]">24x7 support</Link></li>
      </ul>
    </form>
  );
}

export default function Checkout() {
  return (
    <div data-testid="checkout-page" className="max-w-[1200px] mx-auto px-4 md:px-8 py-12">
      <Seo title="Checkout" noindex />
      <h1 className="font-display text-5xl md:text-6xl uppercase">Checkout</h1>
      <Show when="signed-out"><Navigate to="/sign-in?redirect=/checkout" replace /></Show>
      <Show when="signed-in">
        <div className="grid lg:grid-cols-12 gap-10 mt-10">
          <div className="lg:col-span-7"><CheckoutForm /></div>
          <div className="lg:col-span-5"><Summary /></div>
        </div>
      </Show>
    </div>
  );
}
