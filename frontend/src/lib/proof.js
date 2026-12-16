import { useEffect, useState } from "react";
import { pub } from "@/lib/api";

const SESSION_KEY = "hu_session";
export const sessionId = () => {
  let s = localStorage.getItem(SESSION_KEY);
  if (!s) { s = (crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now()).replace(/[^A-Za-z0-9_-]/g, ""); localStorage.setItem(SESSION_KEY, s); }
  return s;
};

// Anonymous heartbeat so "people viewing now" counts are real (no personal data stored).
export function usePresence(productId) {
  useEffect(() => {
    const beat = () => { if (document.visibilityState === "visible") pub.post("/presence", { session: sessionId(), product_id: productId || null }).catch(() => {}); };
    beat();
    const i = setInterval(beat, 45000);
    return () => clearInterval(i);
  }, [productId]);
}

// Polls a real social-proof endpoint; returns null until loaded.
export function useProof(path, every = 60000) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!path) return;
    const load = () => pub.get(path).then((r) => setData(r.data)).catch(() => {});
    load();
    const i = setInterval(load, every);
    return () => clearInterval(i);
  }, [path, every]);
  return data;
}
