import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";

const SITE = "HuHuHu";
const DEFAULT_TITLE = `${SITE} | Graphic Hoodies, Oversized Tees & Sweatpants India`;
const DEFAULT_DESC = "HuHuHu: Beyond Trends. Every Outfit Tells a Story. Printed oversized tees, heavyweight hoodies & baggy sweatpants designed in India. Free shipping above ₹999.";
const abs = (u) => (!u ? u : /^https?:\/\//.test(u) ? u : window.location.origin + u);

// One place for every page's title, description, canonical URL, social cards and structured data.
export default function Seo({ title, description, image, jsonLd, noindex, type = "website" }) {
  const { pathname } = useLocation();
  const full = title ? `${title} | ${SITE}` : DEFAULT_TITLE;
  const desc = (description || DEFAULT_DESC).slice(0, 300);
  const url = window.location.origin + (pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/");
  const img = abs(image) || abs("/og-image.jpg?v=2");
  // index.html carries static tags for link previews that don't run JS; drop them once the page sets its own.
  useEffect(() => { document.querySelectorAll("head [data-static]").forEach((e) => e.remove()); }, []);
  return (
    <Helmet>
      <title>{full}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={url} />
      <meta name="robots" content={noindex ? "noindex, follow" : "index, follow, max-image-preview:large"} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={full} />
      <meta property="og:description" content={desc} />
      <meta property="og:image" content={img} />
      <meta property="og:image:alt" content={title || "HuHuHu streetwear"} />
      <meta name="twitter:title" content={full} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={img} />
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
}
