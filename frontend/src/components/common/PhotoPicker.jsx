import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { pub, errMsg } from "@/lib/api";

// Shrinks a phone photo to a ~1600px JPEG before upload so it's fast on mobile data.
const shrink = (file) => new Promise((res) => {
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    c.toBlob((b) => res(b ? new File([b], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file), "image/jpeg", 0.82);
  };
  img.onerror = () => res(file);
  img.src = URL.createObjectURL(file);
});

// Up to 3 photos for a ticket, each uploaded as soon as it is picked with a progress ring.
export default function PhotoPicker({ value, onChange, onBusy, max = 3 }) {
  const input = useRef(null);
  const [busy, setBusy] = useState([]);
  useEffect(() => { onBusy?.(busy.length > 0); }, [busy.length, onBusy]);
  const pick = async (e) => {
    const files = [...e.target.files].slice(0, max - value.length - busy.length);
    e.target.value = "";
    for (const f of files) {
      const key = `${f.name}-${f.size}-${Math.random().toString(36).slice(2)}`;
      const preview = URL.createObjectURL(f);
      setBusy((b) => [...b, { key, preview, pct: 0 }]);
      try {
        const body = new FormData();
        body.append("file", await shrink(f));
        const r = await pub.post("/tickets/upload", body, { onUploadProgress: (p) => setBusy((b) => b.map((x) => (x.key === key ? { ...x, pct: Math.round((p.loaded / (p.total || 1)) * 100) } : x))) });
        onChange((v) => [...v, { ...r.data, preview }]);
      } catch (er) { toast.error(errMsg(er)); URL.revokeObjectURL(preview); }
      finally { setBusy((b) => b.filter((x) => x.key !== key)); }
    }
  };
  const full = value.length + busy.length >= max;
  return (
    <div data-testid="ticket-photos" className="sm:col-span-2">
      <div className="flex flex-wrap gap-2">
        {value.map((p, i) => (
          <div key={p.id} data-testid={`ticket-photo-${i}`} className="relative h-20 w-20 border border-zinc-300">
            <img src={p.preview} alt={p.name} className="h-full w-full object-cover" />
            <button type="button" data-testid={`ticket-photo-remove-${i}`} aria-label="Remove photo" onClick={() => onChange((v) => v.filter((x) => x.id !== p.id))}
              className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-black text-white grid place-items-center"><X size={12} /></button>
          </div>
        ))}
        {busy.map((b) => (
          <div key={b.key} data-testid="ticket-photo-uploading" className="relative h-20 w-20 border border-zinc-300">
            <img src={b.preview} alt="" className="h-full w-full object-cover opacity-40" />
            <span className="absolute inset-0 grid place-items-center text-xs font-bold"><Loader2 size={16} className="animate-spin" />{b.pct}%</span>
          </div>
        ))}
        {!full && (
          <button type="button" data-testid="ticket-photo-add" onClick={() => input.current?.click()}
            className="h-20 w-20 border-2 border-dashed border-zinc-300 hover:border-black flex flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase text-zinc-600 transition-colors">
            <ImagePlus size={18} />Add photo
          </button>
        )}
      </div>
      <p className="text-xs text-zinc-500 mt-1.5">Add up to {max} photos (damaged piece, size label, parcel). JPG, PNG or WebP, up to 5 MB each.</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pick} />
    </div>
  );
}
