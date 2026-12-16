import { useState } from "react";
import { Download, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fitImage } from "@/lib/shareFit";
import { pub } from "@/lib/api";
import { useStore } from "@/lib/store";
import { festOf, FX_COLOURS } from "@/lib/fest";

// Share the built fit: native share sheet with the story image (Instagram Stories, WhatsApp...), or download + WhatsApp link.
export default function ShareFit({ fit, link, onShared }) {
  const { config } = useStore();
  const [busy, setBusy] = useState(false);
  const counted = () => pub.post("/fits/share", { top: fit.top.id, bottom: fit.bottom.id }).then(() => onShared?.()).catch(() => {});  // feeds Fit of the Week
  const [fallback, setFallback] = useState(null);
  const text = `Built my fit on HuHuHu: ${fit.top.name} + ${fit.bottom.name}. Build yours:`;
  const share = async () => {
    setBusy(true);
    try {
      const css = getComputedStyle(document.documentElement);
      const f = festOf(config);
      const fest = config.campaign ? { greet: f.greet || f.sale, sale: f.sale, endsAt: config.campaign.ends_at, kind: f.fx, colours: FX_COLOURS[f.fx] } : null;
      const blob = await fitImage({ ...fit, fest, bg: css.getPropertyValue("--fest-bg").trim() || "#0a0a0a", accent: css.getPropertyValue("--plate").trim() || "#DB1C22" });
      const file = new File([blob], "huhuhu-my-fit.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My HuHuHu fit", text: `${text} ${link}` });
        counted();
      } else setFallback({ url: URL.createObjectURL(blob) });
    } catch (e) {
      if (e?.name !== "AbortError") toast.error("Couldn't make the image. Try again.");
    } finally { setBusy(false); }
  };
  return (
    <>
      <button type="button" data-testid="fit-share-btn" onClick={share} disabled={busy} className="chip flex items-center gap-2 min-h-10 px-2 -mx-2 text-zinc-600 hover:text-black disabled:opacity-50">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}Share my fit
      </button>
      <Dialog open={Boolean(fallback)} onOpenChange={(o) => { if (!o) { URL.revokeObjectURL(fallback?.url); setFallback(null); } }}>
        <DialogContent data-testid="fit-share-dialog" className="max-w-sm rounded-none border-2 border-black">
          <DialogTitle className="font-display text-2xl uppercase">Share your fit</DialogTitle>
          <DialogDescription className="text-xs text-zinc-600">Save the image and post it to your Instagram Story, or send the link on WhatsApp.</DialogDescription>
          {fallback && <img data-testid="fit-share-preview" src={fallback.url} alt="Your fit" className="w-full max-h-[50vh] object-contain bg-black" />}
          <div className="grid grid-cols-2 gap-2">
            <a data-testid="fit-share-download" href={fallback?.url} download="huhuhu-my-fit.png" onClick={counted} className="btn-dark h-11 text-[11px] flex items-center justify-center gap-1.5"><Download size={13} />Save image</a>
            <a data-testid="fit-share-whatsapp" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noreferrer" onClick={counted} className="h-11 text-[11px] font-extrabold uppercase tracking-wider bg-[#25D366] text-black flex items-center justify-center">WhatsApp</a>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
