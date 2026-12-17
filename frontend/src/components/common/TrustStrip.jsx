import { Layers, ShieldCheck, Truck, Headphones } from "lucide-react";

const ITEMS = [
  [Layers, "Crafted", "not massed", "40 pieces per design. Thick cotton, prints that never crack"],
  [ShieldCheck, "Smooth & secure", "checkout", "UPI, cards, netbanking & wallets via Razorpay"],
  [Truck, "Delivered", "on point", "Printed fresh for you, tracking link by email"],
  [Headphones, "No stress", "just support", "Real humans on WhatsApp, tension-free exchange"],
];

export default function TrustStrip() {
  return (
    <section data-testid="trust-strip" className="max-w-[1400px] mx-auto px-4 md:px-8 py-8 md:py-14 grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
      {ITEMS.map(([I, a, b, s]) => (
        <div key={a} className="box p-4 md:p-8 flex flex-row md:flex-col items-center gap-3 md:gap-0 text-left md:text-center bg-white hover:-translate-y-1 transition-transform">
          <I strokeWidth={1.25} className="text-zinc-900 h-7 w-7 md:h-11 md:w-11 shrink-0" />
          <p className="font-mono font-bold uppercase text-[11px] sm:text-sm md:text-lg leading-tight md:mt-6">{a}<br />{b}</p>
          <p className="text-xs text-zinc-500 mt-3 hidden sm:block">{s}</p>
        </div>
      ))}
    </section>
  );
}
