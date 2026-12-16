import { MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store";

export default function WhatsAppButton() {
  const { config } = useStore();
  if (!config.whatsapp_number) return null;
  const n = config.whatsapp_number.length === 10 ? "91" + config.whatsapp_number : config.whatsapp_number;
  return (
    <a data-testid="whatsapp-chat-btn" href={`https://wa.me/${n}?text=${encodeURIComponent("Hi HuHuHu! I need help with")}`} target="_blank" rel="noopener noreferrer"
      aria-label="Chat on WhatsApp" className="fixed bottom-5 right-5 z-30 h-14 w-14 rounded-full bg-[#25D366] text-white grid place-items-center shadow-xl hover:scale-105 transition-transform">
      <MessageCircle size={26} />
    </a>
  );
}
