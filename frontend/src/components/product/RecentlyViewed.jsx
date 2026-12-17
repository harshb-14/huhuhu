import { useCachedGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import ProductRail from "@/components/product/ProductRail";

// Returning visitors: the pieces they looked at before, with today's price and stock (the stored copy is only used for the order).
export default function RecentlyViewed({ exclude, testid = "recent-rail", className = "" }) {
  const { recent } = useStore();
  const live = useCachedGet("/products", { limit: 100 }, []);
  const byId = new Map((live || []).map((p) => [p.id, p]));
  const items = recent.map((p) => byId.get(p.id)).filter((p) => p && p.id !== exclude).slice(0, 8);
  if (!items.length) return null;
  return <div className={className}><ProductRail testid={testid} eyebrow="Pick up where you left off" title="Recently viewed" items={items} /></div>;
}
