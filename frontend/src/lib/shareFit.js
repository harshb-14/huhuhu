import { inr } from "@/lib/format";

const load = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = src; });

function cover(ctx, img, x, y, w, h, alignTop = true) {
  const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r;
  ctx.drawImage(img, x + (w - iw) / 2, alignTop ? y : y + (h - ih) / 2, iw, ih);
}

function sticker(ctx, { x, y, rot, pad = 26, bg, ink, lines }) {
  ctx.save(); ctx.translate(x, y); ctx.rotate((rot * Math.PI) / 180);
  const w = Math.max(...lines.map((l) => { ctx.font = l.font; return ctx.measureText(l.text).width; })) + pad * 2;
  const h = lines.reduce((s, l) => s + l.size * 1.15, 0) + pad * 1.6;
  ctx.fillStyle = "#000"; ctx.fillRect(10, 10, w, h);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#000"; ctx.lineWidth = 5; ctx.strokeRect(0, 0, w, h);
  let ty = pad * 0.8;
  lines.forEach((l) => { ty += l.size; ctx.font = l.font; ctx.fillStyle = ink; ctx.fillText(l.text, pad, ty); ty += l.size * 0.15; });
  ctx.restore();
}

const left = (to) => {
  const m = Math.max(0, Math.floor((new Date(to) - Date.now()) / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return d ? `${d}D ${String(h).padStart(2, "0")}H ${String(mm).padStart(2, "0")}M` : `${String(h).padStart(2, "0")}H ${String(mm).padStart(2, "0")}M`;
};

// Festival stickers for live sales: confetti for the theme, a greeting sticker and a "sale ends in" countdown sticker.
function stickers(ctx, fest, { fx, fy, fw, fh, W, accent }) {
  const cols = fest.colours || ["#ffffff", accent];
  for (let i = 0; i < 46; i++) {
    const x = (i * 197) % W, y = 40 + ((i * 131) % 150) + (i % 3 ? 0 : fy + fh - 120);
    ctx.fillStyle = cols[i % cols.length]; ctx.save(); ctx.translate(x, y); ctx.rotate(i);
    if (fest.kind === "snow" || fest.kind === "colour") { ctx.beginPath(); ctx.arc(0, 0, 6 + (i % 4) * 2, 0, 7); ctx.fill(); }
    else if (fest.kind === "hearts") { ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-14, -4, -6, -14, 0, -6); ctx.bezierCurveTo(6, -14, 14, -4, 0, 8); ctx.fill(); }
    else if (fest.kind === "sparkle" || fest.kind === "stars") { ctx.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 4 : 14, a = (k * Math.PI) / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); }
    else ctx.fillRect(-5, -9, 10, 18);
    ctx.restore();
  }
  sticker(ctx, { x: fx + 30, y: fy + 40, rot: -7, bg: accent, ink: "#fff", lines: [{ text: fest.greet.toUpperCase(), font: "64px Anton, Impact, sans-serif", size: 64 }] });
  if (fest.endsAt) sticker(ctx, { x: fx + fw - 400, y: fy + fh - 230, rot: 6, bg: "#FFD60A", ink: "#000", lines: [
    { text: `${fest.sale.toUpperCase()} ENDS IN`, font: "700 28px 'Space Mono', monospace", size: 28 },
    { text: left(fest.endsAt), font: "64px Anton, Impact, sans-serif", size: 64 },
  ] });
}

// Story-size (1080x1920) image of the fit: the person wearing it, piece names, fit price and the link.
export async function fitImage({ top, bottom, photo, topLook, bottomLook, price, was, bg = "#0a0a0a", accent = "#DB1C22", fest = null }) {
  const W = 1080, H = 1920, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  await document.fonts?.ready;
  const fx = 90, fy = 210, fw = 900, fh = 1200;
  ctx.fillStyle = "#efefed"; ctx.fillRect(fx, fy, fw, fh);
  ctx.save(); ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip();
  if (photo) cover(ctx, await load(photo), fx, fy, fw, fh);
  else {
    if (bottomLook) cover(ctx, await load(bottomLook), fx, fy, fw, fh);
    else cover(ctx, await load(bottom.images[0]), fx, fy + fh * 0.5, fw, fh * 0.5, false);
    const t = document.createElement("canvas"); t.width = fw; t.height = fh;
    const tc = t.getContext("2d");
    if (topLook) cover(tc, await load(topLook), 0, 0, fw, fh);
    else cover(tc, await load(top.images[0]), 0, 0, fw, fh * 0.58);
    if (topLook) {
      const g = tc.createLinearGradient(0, fh * 0.48, 0, fh * 0.53);
      g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)");
      tc.globalCompositeOperation = "destination-in"; tc.fillStyle = g; tc.fillRect(0, 0, fw, fh);
    }
    ctx.drawImage(t, fx, fy);
  }
  ctx.restore();
  ctx.fillStyle = "#fff"; ctx.textBaseline = "alphabetic";
  ctx.font = "700 30px 'Space Mono', monospace"; ctx.fillStyle = accent; ctx.fillText("MY FIT · HUHUHU", fx, 150);
  ctx.fillStyle = "#fff"; ctx.font = "88px Anton, Impact, sans-serif";
  ctx.fillText("BUILT MY FIT.", fx, fy + fh + 120);
  ctx.font = "600 38px Archivo, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillText(top.name, fx, fy + fh + 190);
  ctx.fillText(`+ ${bottom.name}`, fx, fy + fh + 242);
  ctx.font = "700 64px 'Space Mono', monospace"; ctx.fillStyle = "#fff"; ctx.fillText(inr(price), fx, fy + fh + 340);
  if (was > price) { const x = fx + ctx.measureText(inr(price)).width + 30; ctx.font = "400 38px 'Space Mono', monospace"; ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fillText(inr(was), x, fy + fh + 340); const w = ctx.measureText(inr(was)).width; ctx.fillRect(x, fy + fh + 326, w, 4); }
  ctx.fillStyle = accent; ctx.fillRect(fx, H - 120, 420, 64);
  ctx.fillStyle = "#fff"; ctx.font = "700 28px 'Space Mono', monospace"; ctx.fillText("BUILD YOURS ↗", fx + 24, H - 77);
  ctx.font = "400 28px 'Space Mono', monospace"; ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillText(window.location.host + "/fit-builder", fx + 450, H - 77, W - fx - (fx + 450));
  try { const logo = await load("/logo-light-sm.webp"); const lh = 110, lw = (logo.width / logo.height) * lh; ctx.drawImage(logo, W - fx - lw, 60, lw, lh); } catch { /* logo is decoration */ }
  if (fest) stickers(ctx, fest, { fx, fy, fw, fh, W, accent });
  return new Promise((res) => c.toBlob(res, "image/png"));
}
