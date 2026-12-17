import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bell, Flame, Lock } from "lucide-react";
import { toast } from "sonner";
import { pub, errMsg } from "@/lib/api";
import { cdn } from "@/lib/format";
import Countdown from "@/components/common/Countdown";
import Logo from "@/components/common/Logo";
import ProductCard from "@/components/product/ProductCard";
import Seo from "@/components/common/Seo";
import ErrorScreen from "@/components/common/ErrorScreen";
import { BannerSk } from "@/components/common/Skeleton";

function EarlyAccess({ slug, onJoined }) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [done, setDone] = useState(() => localStorage.getItem(`hu_ea_${slug}`) === "1");
  const join = async (e) => {
    e.preventDefault();
    try {
      const r = await pub.post(`/campaigns/${slug}/early-access`, { email, phone });
      localStorage.setItem(`hu_ea_${slug}`, "1"); setDone(true); onJoined(r.data.signups); toast.success("You're on the early-access list");
    } catch (er) { toast.error(errMsg(er)); }
  };
  if (done) return <p data-testid="early-access-done" className="mt-8 border-2 border-white/30 p-5 font-semibold">You're in. We'll ping you before it goes live, so you shop first.</p>;
  return (
    <form onSubmit={join} className="mt-8 grid sm:grid-cols-[1fr_1fr_auto] gap-2 max-w-2xl">
      <input data-testid="early-access-email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="h-12 px-4 bg-white text-black outline-none" />
      <input data-testid="early-access-phone" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="Phone (optional)" className="h-12 px-4 bg-white text-black outline-none" />
      <button data-testid="early-access-submit" className="btn-red h-12 px-6 text-xs flex items-center gap-2 justify-center"><Bell size={14} />Get early access</button>
    </form>
  );
}

function Meter({ meter }) {
  if (!meter.left && !meter.claimed) return null;
  return (
    <div data-testid="stock-meter" className="mt-8 max-w-xl">
      <div className="flex justify-between text-sm font-semibold"><span className="flex items-center gap-1.5"><Flame size={14} className="text-amber-400" />{meter.pct}% claimed</span><span>{meter.left} pieces left</span></div>
      <div className="h-3 bg-white/15 mt-2 overflow-hidden"><div className="h-full bg-[var(--accent)] transition-[width] duration-1000" style={{ width: `${Math.max(3, meter.pct)}%` }} /></div>
      <p className="text-xs text-white/60 mt-2">Limited run. Once a size is gone, it's gone.</p>
    </div>
  );
}

export default function Drop() {
  const { slug } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => { pub.get(`/campaigns/${slug}`).then((r) => setD(r.data)).catch(() => setErr(true)); }, [slug]);
  if (err) return <ErrorScreen kind="drop" />;
  if (!d) return <BannerSk />;
  const { campaign: c, status, products, meter } = d;
  return (
    <div data-testid="drop-page">
      <Seo title={c.name} description={`${c.subheadline || ""} ${c.name} at HuHuHu: limited printed hoodies, tees & sweatpants with festival prices. Free shipping above ₹999.`.trim()} image={c.hero_image || products[0]?.images[0]} />
      <section className="relative bg-zinc-950 text-white overflow-hidden">
        {(c.hero_image || products[0]) && <img src={cdn(c.hero_image || products[0].images[0], 1400)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="relative max-w-[1400px] mx-auto px-4 md:px-8 py-16 md:py-24">
          <Logo light className="h-14 mb-5" />
          <p className="chip text-[var(--accent)] bg-white w-fit px-3 py-1.5">{status === "live" ? "Live now" : status === "upcoming" ? "Dropping soon" : "This drop has ended"}</p>
          <h1 data-testid="drop-title" className="font-display uppercase text-6xl md:text-8xl leading-[.9] mt-5">{c.headline || c.name}</h1>
          <p className="text-white/80 max-w-xl mt-4">{c.subheadline}</p>
          {c.discount_percent > 0 && status !== "ended" && <p data-testid="drop-discount" className="font-display text-3xl uppercase mt-6 text-[var(--brand)] bg-white w-fit px-4 py-2">Extra {c.discount_percent}% off · auto-applied</p>}
          {status !== "ended" && <div className="mt-8"><p className="chip text-white/60 mb-2">{status === "live" ? "Ends in" : "Starts in"}</p><Countdown testid="drop-page-countdown" to={status === "live" ? c.ends_at : c.starts_at} dark /></div>}
          {status === "upcoming" && c.early_access && <EarlyAccess slug={slug} onJoined={(n) => setD({ ...d, signups: n })} />}
          {status === "upcoming" && d.signups > 0 && <p data-testid="drop-signups" className="text-sm text-white/70 mt-3">{d.signups} {d.signups === 1 ? "person has" : "people have"} joined early access</p>}
          {status === "live" && <Meter meter={meter} />}
        </div>
      </section>
      <section className="max-w-[1400px] mx-auto px-4 md:px-8 py-14">
        <h2 className="font-display text-4xl uppercase">{status === "upcoming" ? "Sneak peek" : "The drop"}</h2>
        <div className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10 mt-8 ${status === "upcoming" ? "relative" : ""}`}>
          {products.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
        {status === "upcoming" && <p className="mt-8 text-sm text-zinc-600 flex items-center gap-2"><Lock size={14} />The {c.discount_percent ? `${c.discount_percent}% festival price` : "drop"} unlocks when the countdown hits zero.</p>}
      </section>
    </div>
  );
}
