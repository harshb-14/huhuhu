const ICONS = [["googlepay/4285F4", "Google Pay"], ["phonepe", "PhonePe"], ["paytm", "Paytm"], ["visa", "Visa"], ["mastercard", "Mastercard"], ["americanexpress", "Amex"]];

const Upi = () => (
  <span className="h-full px-1.5 flex items-center font-black italic text-[11px] tracking-tight leading-none">
    <span className="text-zinc-700">UPI</span><span className="ml-0.5 text-[#F37021]">▶</span>
  </span>
);

// Real brand marks build instant trust at the moment of paying.
export default function PaymentLogos({ size = "md", className = "" }) {
  const h = size === "sm" ? "h-7" : "h-9";
  return (
    <div data-testid="payment-logos" className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className={`${h} border border-zinc-200 bg-white grid place-items-center`}><Upi /></span>
      {ICONS.map(([slug, name]) => (
        <span key={slug} className={`${h} px-2 border border-zinc-200 bg-white grid place-items-center`}>
          <img src={`https://cdn.simpleicons.org/${slug}`} alt={name} title={name} loading="lazy" width="40" height="16" className="h-4 w-auto max-w-[44px]" />
        </span>
      ))}
      <span className={`${h} px-2 border border-zinc-200 bg-white flex items-center gap-1 text-[10px] font-bold text-zinc-600`}>
        <img src="https://cdn.simpleicons.org/razorpay" alt="" loading="lazy" width="14" height="14" className="h-3.5 w-auto" />Razorpay secured
      </span>
    </div>
  );
}
