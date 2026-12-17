import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Show } from "@clerk/react";
import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuthedApi } from "@/lib/api";
import { inr } from "@/lib/format";
import Seo from "@/components/common/Seo";
import { PanelSk } from "@/components/common/Skeleton";

const Step = ({ n, title, body }) => (
  <li className="flex gap-4"><span className="font-display text-3xl text-[var(--brand)] w-8 shrink-0">{n}</span><div><p className="font-semibold">{title}</p><p className="text-sm text-zinc-600 mt-0.5">{body}</p></div></li>
);

function Mine() {
  const api = useAuthedApi();
  const [d, setD] = useState(null);
  useEffect(() => { api("get", "/referral/me").then(setD).catch(() => toast.error("Couldn't load your invite code. Refresh and try again.")); }, [api]);
  if (!d) return <PanelSk rows={3} className="mt-8" />;
  const link = `${window.location.origin}/?ref=${d.code}`;
  const text = `Get ${inr(d.friend_perk)} off your first HuHuHu order (above ${inr(d.friend_min)}). Use my link: ${link}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => toast.success("Invite link copied"), () => toast.error("Couldn't copy. Select the link and copy it."));
  return (
    <div className="mt-8">
      <div className="border-2 border-dashed border-zinc-900 p-6">
        <p className="chip text-zinc-500">Your personal code</p>
        <p data-testid="ref-code" className="font-mono text-4xl font-bold tracking-widest mt-1">{d.code}</p>
        <p className="text-sm text-zinc-500 mt-3 break-all">{link}</p>
        <div className="flex flex-wrap gap-3 mt-5">
          <button onClick={copy} className="btn-red px-6 py-3 flex items-center gap-2"><Copy size={16} />Copy link</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="btn-ghost px-6 py-3 flex items-center gap-2"><MessageCircle size={16} />Send on WhatsApp</a>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 mt-6 text-center">
        {[["Friends joined", d.friends], ["Waiting for delivery", d.waiting], ["Rewards earned", d.earned]].map(([l, v]) => (
          <div key={l} className="border border-zinc-200 p-4"><p className="font-display text-3xl">{v}</p><p className="text-xs text-zinc-500 mt-1">{l}</p></div>
        ))}
      </div>
      {d.rewards.length > 0 && (
        <div className="mt-6">
          <p className="chip text-zinc-500 mb-2">Your reward codes</p>
          <ul className="space-y-2">
            {d.rewards.map((r) => (
              <li key={r.code} className="flex items-center justify-between border border-zinc-200 px-4 py-3">
                <span className={`font-mono font-bold ${r.used || r.expired ? "line-through text-zinc-400" : ""}`}>{r.code}</span>
                <span className="text-xs text-zinc-500">{r.used ? "Used" : r.expired ? "Expired" : `${inr(d.reward)} off · valid till ${new Date(r.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-zinc-500 mt-6">You can earn up to {d.cap} rewards. Rewards are single use, valid for 90 days, on orders of {inr(d.reward_min)}+.</p>
    </div>
  );
}

export default function Refer() {
  return (
    <div data-testid="refer-page" className="max-w-[720px] mx-auto px-4 md:px-8 py-12">
      <Seo title="Invite friends, get ₹100 off" description="Send a friend ₹100 off their first HuHuHu order. When it arrives, you get ₹100 off too." />
      <p className="chip text-[var(--brand)]">Invite a friend</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-2">They get ₹100.<br />You get ₹100.</h1>
      <ul className="mt-8 space-y-5">
        <Step n="1" title="Share your link" body="Your friend gets ₹100 off their first order above ₹999." />
        <Step n="2" title="They order and it arrives" body="We wait until their order is delivered, so returns and cancellations never count." />
        <Step n="3" title="You get ₹100 off" body="A single-use code lands in your email and on this page." />
      </ul>
      <Show when="signed-in"><Mine /></Show>
      <Show when="signed-out"><Link to="/sign-in?redirect=/refer" className="btn-red px-6 py-3 inline-block mt-8">Sign in to get your link</Link></Show>
    </div>
  );
}
