import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export const CATEGORY = { hoodies: "Hoodies", tees: "Oversized Tees", sweatpants: "Sweatpants" };

// Google breadcrumb rich result for the same trail.
export const crumbLd = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.to ? { item: window.location.origin + c.to } : {}) })),
});

// Visible trail: Home / Category / Story / Page. Last item is the current page (not a link).
export default function Breadcrumbs({ items, className = "" }) {
  return (
    <nav aria-label="Breadcrumb" data-testid="breadcrumbs" className={`text-xs text-zinc-500 ${className}`}>
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((c, i) => (
          <li key={c.label} className="flex items-center gap-1 min-w-0">
            {i > 0 && <ChevronRight size={12} aria-hidden="true" className="shrink-0" />}
            {c.to && i < items.length - 1
              ? <Link to={c.to} data-testid={`crumb-${i}`} className="inline-block py-2 hover:text-zinc-900 underline-offset-2 hover:underline">{c.label}</Link>
              : <span aria-current="page" className="text-zinc-900 truncate max-w-[60vw]">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
