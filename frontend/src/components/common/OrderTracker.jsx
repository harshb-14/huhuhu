const STEPS = ["placed", "processing", "shipped", "out_for_delivery", "delivered"];
const LABEL = { out_for_delivery: "out for delivery" };

export default function OrderTracker({ status }) {
  if (status === "cancelled") return <p className="chip text-red-600">Cancelled</p>;
  const idx = STEPS.indexOf(status);
  return (
    <div data-testid="order-tracker" className="flex items-start gap-1">
      {STEPS.map((s, i) => (
        <div key={s} className="flex-1 basis-0 min-w-0">
          <div className={`h-1.5 ${i <= idx ? "bg-[var(--brand)]" : "bg-zinc-200"}`} />
          <p className={`chip mt-2 text-[10px] sm:text-xs leading-tight break-words ${i <= idx ? "text-black" : "text-zinc-400"}`}>{LABEL[s] || s}</p>
        </div>
      ))}
    </div>
  );
}
