import { Instagram, Linkedin, MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store";

// Social links from admin content; only filled-in profiles are shown.
export default function Socials({ testid = "socials", dark = false, always = false }) {
  const { config } = useStore();
  const s = config.content.site.socials || {};
  const wa = config.whatsapp_number && `https://wa.me/91${config.whatsapp_number.slice(-10)}`;
  const items = [["instagram", "Instagram", Instagram, s.instagram || (always && "https://www.instagram.com/")], ["linkedin", "LinkedIn", Linkedin, s.linkedin || (always && "https://www.linkedin.com/")], ["whatsapp", "WhatsApp", MessageCircle, wa]].filter((i) => i[3]);
  if (!items.length) return null;
  const cls = dark ? "border-white/40 text-white hover:bg-white hover:text-black" : "border-zinc-900 hover:bg-zinc-900 hover:text-white";
  return (
    <div data-testid={testid} className="flex gap-2">
      {items.map(([k, label, I, href]) => (
        <a key={k} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} data-testid={`${testid}-${k}`}
          className={`h-11 w-11 grid place-items-center border transition-colors ${cls}`}><I size={17} /></a>
      ))}
    </div>
  );
}
