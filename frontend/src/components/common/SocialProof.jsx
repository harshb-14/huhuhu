import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { pub } from "@/lib/api";
import { cdn } from "@/lib/format";

// Real purchases only (first name + city); stays hidden until the store has recent orders.
export default function SocialProof() {
  const [items, setItems] = useState([]);
  const [cur, setCur] = useState(null);
  useEffect(() => { pub.get("/proof/recent").then((r) => setItems(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    if (!items.length) return;
    let i = 0;
    let hide;
    const show = () => { setCur(items[i % items.length]); i += 1; hide = setTimeout(() => setCur(null), 5000); };
    const first = setTimeout(show, 9000);
    const iv = setInterval(show, 30000);
    return () => { clearTimeout(first); clearTimeout(hide); clearInterval(iv); };
  }, [items]);
  if (!cur) return null;
  const ago = cur.mins < 60 ? `${cur.mins} min ago` : cur.mins < 1440 ? `${Math.floor(cur.mins / 60)}h ago` : `${Math.floor(cur.mins / 1440)}d ago`;
  return (
    <Link to={`/product/${cur.slug}`} data-testid="social-proof-popup" className="fixed bottom-24 right-5 z-30 rise hidden sm:flex items-center gap-3 bg-white border border-zinc-200 p-3 pr-5 max-w-xs shadow-2xl">
      <img src={cdn(cur.image, 120)} alt="" className="h-14 w-12 object-cover" />
      <div className="text-xs">
        <p className="text-zinc-600">{cur.who} just bought</p>
        <p className="font-bold text-sm leading-tight">{cur.name}</p>
        <p className="chip text-[var(--brand)] mt-1">{ago} · verified order</p>
      </div>
    </Link>
  );
}
