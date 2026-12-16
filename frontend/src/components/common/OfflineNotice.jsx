import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

// Small pill when the phone loses network, so a stuck page never feels broken.
export default function OfflineNotice() {
  const [off, setOff] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(false), down = () => setOff(true);
    window.addEventListener("online", on); window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", down); };
  }, []);
  if (!off) return null;
  return (
    <div data-testid="offline-notice" role="status" className="fixed z-[60] left-1/2 -translate-x-1/2 top-3 bg-black text-white chip px-4 py-2.5 flex items-center gap-2 shadow-lg animate-[rise_.3s_ease_both]">
      <WifiOff size={13} />You're offline. Your bag is saved.
    </div>
  );
}
