import { useState } from "react";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useAuthedApi, errMsg } from "@/lib/api";
import { cdn } from "@/lib/format";

// Signed direct upload to Cloudinary; falls back to pasting image links when uploads aren't configured.
export default function ImageInput({ value, onChange, multiple = true, testid = "image-input" }) {
  const api = useAuthedApi();
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const list = multiple ? value : value ? [value] : [];
  const push = (urls) => onChange(multiple ? [...value, ...urls] : urls[0]);

  const upload = async (files) => {
    setBusy(true);
    try {
      const sig = await api("get", "/admin/upload-signature");
      const urls = [];
      for (const file of files) {
        if (file.size > 8 * 1024 * 1024) { toast.error(`${file.name} is over 8MB`); continue; }
        const fd = new FormData();
        Object.entries({ file, api_key: sig.api_key, timestamp: sig.timestamp, signature: sig.signature, folder: sig.folder }).forEach(([k, v]) => fd.append(k, v));
        const r = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, { method: "POST", body: fd });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error?.message || "Upload failed");
        urls.push(j.secure_url);
      }
      if (urls.length) push(urls);
    } catch (e) { toast.error(e.response ? errMsg(e) : e.message); }
    setBusy(false);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {list.map((u, i) => (
          <div key={u + i} className="relative h-20 w-16 border border-zinc-200">
            <img src={cdn(u, 120)} alt="" className="h-full w-full object-cover" />
            <button type="button" aria-label="Remove image" onClick={() => onChange(multiple ? value.filter((_, j) => j !== i) : "")} className="absolute -top-2 -right-2 bg-zinc-900 text-white rounded-full h-5 w-5 grid place-items-center"><X size={10} /></button>
          </div>
        ))}
        <label className="h-20 w-16 border-2 border-dashed border-zinc-300 grid place-items-center cursor-pointer hover:border-zinc-900 text-zinc-500">
          {busy ? <span className="text-[10px]">...</span> : <Upload size={16} />}
          <input data-testid={`${testid}-file`} type="file" accept="image/*" multiple={multiple} className="hidden" onChange={(e) => e.target.files.length && upload([...e.target.files])} />
        </label>
      </div>
      <div className="flex mt-2">
        <input data-testid={`${testid}-url`} value={link} onChange={(e) => setLink(e.target.value)} placeholder="...or paste an image link (https://)" className="field h-9 text-xs" />
        <button type="button" data-testid={`${testid}-add`} onClick={() => { if (/^https:\/\//.test(link)) { push([link.trim()]); setLink(""); } else toast.error("Use an https:// link"); }} className="btn-dark px-3 text-[10px]">Add</button>
      </div>
    </div>
  );
}
