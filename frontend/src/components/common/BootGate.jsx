import { useEffect, useState } from "react";

let done = false; // only the very first screen of a visit waits; later navigation is already warm

const inView = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
};

// First screen is "ready" when fonts are in, the page has content, nothing on screen is still a skeleton
// and every photo on screen has arrived.
function firstScreenReady() {
  if (document.fonts && document.fonts.status !== "loaded") return false;
  const main = document.querySelector("main");
  if (!main || main.textContent.trim().length < 10) return false;
  if ([...document.querySelectorAll('.shimmer, .animate-pulse, [aria-busy="true"], [data-testid="page-loader"]')].some(inView)) return false;
  return [...document.querySelectorAll("header img, main img")].filter((i) => i.loading !== "lazy" || inView(i)).filter(inView).every((i) => i.complete);
}

// Keeps the blinking-mascot loader over the whole site until the first screen is fully painted (max 3s).
export default function BootGate({ maxWait = 3000 }) {
  const [ready, setReady] = useState(done);
  const [gone, setGone] = useState(done);
  useEffect(() => {
    if (done) return;
    let ok = 0;
    const tick = setInterval(() => { ok = firstScreenReady() ? ok + 1 : 0; if (ok >= 2) setReady(true); }, 200);
    const cap = setTimeout(() => setReady(true), maxWait);
    return () => { clearInterval(tick); clearTimeout(cap); };
  }, [maxWait]);
  useEffect(() => {
    if (!ready) { document.documentElement.style.overflow = "hidden"; return; }
    done = true;
    document.documentElement.style.overflow = "";
    const t = setTimeout(() => setGone(true), 320);
    return () => clearTimeout(t);
  }, [ready]);
  if (gone) return null;
  return (
    <div data-testid="boot-gate" role="status" aria-label="Loading" aria-hidden={ready}
      className={`fixed inset-0 z-[300] bg-white grid place-items-center transition-opacity duration-300 ${ready ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
      <img data-instant src="/mascot-loader.gif" alt="" width="96" height="47" className="w-24 h-auto select-none" draggable="false" />
    </div>
  );
}
