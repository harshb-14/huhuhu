import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/react";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
export const pub = axios.create({ baseURL: API });

// Shared public reads: one request per path at a time, last answer kept in localStorage so repeat visits paint instantly.
const inflight = new Map();
const SWR = "hu_swr:";
export const peek = (key) => { try { return JSON.parse(localStorage.getItem(SWR + key)); } catch { return null; } };
export function cachedGet(path, params, maxAge = 60_000) {
  const key = path + (params ? "?" + new URLSearchParams(params).toString() : "");
  const hit = inflight.get(key);
  if (hit && Date.now() - hit.at < maxAge) return hit.p;
  const p = pub.get(path, { params }).then((r) => { try { localStorage.setItem(SWR + key, JSON.stringify(r.data)); } catch { /* storage full */ } return r.data; });
  p.catch(() => inflight.delete(key));
  inflight.set(key, { p, at: Date.now() });
  return p;
}
export function useCachedGet(path, params, fallback = null) {
  const key = path + (params ? "?" + new URLSearchParams(params).toString() : "");
  const [data, setData] = useState(() => peek(key) ?? fallback);
  useEffect(() => { let on = true; cachedGet(path, params).then((d) => on && setData(d)).catch(() => {}); return () => { on = false; }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
}

export function useAuthedApi() {
  const { getToken } = useAuth();
  return useCallback(async (method, url, data) => {
    const token = await getToken();
    const r = await axios({ method, url: API + url, data, headers: { Authorization: `Bearer ${token}` } });
    return r.data;
  }, [getToken]);
}

// Turns validation errors into plain words, e.g. "Item 2 question is too short (min 3 characters)".
const FIELD = { q: "question", a: "answer", to: "link", slug: "link name", seo_title: "Google title", seo_description: "Google description" };
function friendly({ loc = [], msg = "", type = "", ctx = {} }) {
  const parts = loc.filter((x) => x !== "body");
  const idx = parts.filter((x) => typeof x === "number").map((n) => n + 1);
  const name = String([...parts].reverse().find((x) => typeof x === "string") || "field");
  const label = (FIELD[name] || name.replace(/_/g, " "));
  const where = `${idx.length ? `Item ${idx.join(".")} ` : ""}${label}`;
  if (type === "string_too_short") return `${where} is too short (min ${ctx.min_length} characters)`;
  if (type === "string_too_long") return `${where} is too long (max ${ctx.max_length} characters)`;
  if (type === "string_pattern_mismatch") return `${where} isn't valid${/https/.test(ctx.pattern || "") ? ": use a full link starting with https://" : ""}`;
  if (type === "too_short") return `${where} needs at least ${ctx.min_length} item(s)`;
  if (type === "too_long") return `${where} can have at most ${ctx.max_length} items`;
  if (type === "missing") return `${where} is required`;
  return `${where}: ${msg.replace(/^Value error, /, "")}`;
}

export const errMsg = (e) => {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d[0]?.msg) return friendly(d[0]);
  return "Something broke. Try again?";
};

export function useDownload() {
  const { getToken } = useAuth();
  return useCallback(async (url, filename) => {
    const r = await axios.get(API + url, { responseType: "blob", headers: { Authorization: `Bearer ${await getToken()}` } });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(r.data);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }, [getToken]);
}

// Object URL for an authed image (an <img src> can't send the auth header).
export function useAuthedImage(url) {
  const { getToken } = useAuth();
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let u, off = false;
    (async () => {
      try {
        const r = await axios.get(API + url, { responseType: "blob", headers: { Authorization: `Bearer ${await getToken()}` } });
        if (!off) { u = URL.createObjectURL(r.data); setSrc(u); }
      } catch { if (!off) setSrc(false); }
    })();
    return () => { off = true; if (u) URL.revokeObjectURL(u); };
  }, [url, getToken]);
  return src;
}
