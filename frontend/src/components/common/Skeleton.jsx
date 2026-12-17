// Loading placeholders shaped like the real content (same sizes, so nothing jumps when data lands).
// Every block shimmers; reduced-motion users get a still tint (see .shimmer in index.css).
const cx = (...a) => a.filter(Boolean).join(" ");

export const Sk = ({ className = "", dark = false, style }) => <div aria-hidden="true" style={style} className={cx("shimmer", dark ? "bg-zinc-800" : "bg-zinc-100", className)} />;

// Wrapper that tells assistive tech (and BootGate) something is loading.
export const Busy = ({ className = "", testid, children }) => (
  <div role="status" aria-busy="true" aria-live="polite" data-testid={testid} className={className}>
    <span className="sr-only">Loading</span>
    {children}
  </div>
);

const stagger = (i) => ({ animationDelay: `${i * 90}ms` });

export const CardSk = ({ i = 0 }) => (
  <div aria-hidden="true">
    <Sk className="aspect-[4/5]" style={stagger(i)} />
    <Sk className="h-4 w-3/4 mt-3" style={stagger(i)} />
    <Sk className="h-4 w-1/3 mt-2" style={stagger(i)} />
  </div>
);

export const GridSk = ({ n = 8, className = "grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-8 md:gap-x-5" }) => (
  <Busy className={className}>{Array.from({ length: n }, (_, i) => <CardSk key={i} i={i} />)}</Busy>
);

// Rows with a thumbnail, like order or ticket lists.
export const ListSk = ({ n = 3, className = "" }) => (
  <Busy className={cx("space-y-4", className)}>
    {Array.from({ length: n }, (_, i) => (
      <div key={i} className="border border-zinc-200 p-6 flex gap-5">
        <Sk className="h-20 w-20 shrink-0" style={stagger(i)} />
        <div className="flex-1 space-y-3">
          <Sk className="h-5 w-1/3" style={stagger(i)} />
          <Sk className="h-4 w-2/3" style={stagger(i)} />
          <Sk className="h-4 w-1/2" style={stagger(i)} />
        </div>
      </div>
    ))}
  </Busy>
);

// Generic panel: a heading line and a few content rows (account cards, admin tables, forms).
export const PanelSk = ({ rows = 4, className = "" }) => (
  <Busy className={cx("space-y-4", className)}>
    <Sk className="h-8 w-1/3" />
    {Array.from({ length: rows }, (_, i) => <Sk key={i} className="h-14" style={stagger(i + 1)} />)}
  </Busy>
);

export const ProductPageSk = () => (
  <Busy testid="product-skeleton" className="max-w-[1400px] mx-auto px-4 md:px-8 py-8 grid md:grid-cols-2 gap-8 md:gap-12">
    <div className="grid grid-cols-[64px_1fr] gap-3">
      <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Sk key={i} className="aspect-square" style={stagger(i)} />)}</div>
      <Sk className="aspect-[4/5]" />
    </div>
    <div className="space-y-5">
      <Sk className="h-4 w-24" /><Sk className="h-10 w-4/5" /><Sk className="h-7 w-40" />
      <div className="flex gap-2 pt-2">{[0, 1, 2, 3].map((i) => <Sk key={i} className="h-9 w-9 rounded-full" style={stagger(i)} />)}</div>
      <div className="flex gap-2">{[0, 1, 2, 3, 4].map((i) => <Sk key={i} className="h-11 w-14" style={stagger(i)} />)}</div>
      <Sk className="h-14 w-full" /><Sk className="h-24 w-full" />
    </div>
  </Busy>
);

export const OrderSk = () => (
  <Busy testid="order-skeleton" className="grid lg:grid-cols-12 gap-10">
    <div className="lg:col-span-7 space-y-5">
      <Sk className="h-8 w-64" /><Sk className="h-24 w-full max-w-xl" /><Sk className="h-4 w-full max-w-md" />
      <div className="grid grid-cols-2 gap-4 max-w-md"><Sk className="h-20" /><Sk className="h-20" /></div>
      <Sk className="h-16 max-w-md" /><Sk className="h-28 max-w-md" />
    </div>
    <div className="lg:col-span-5"><Sk className="h-80" /></div>
  </Busy>
);

export const ArticleSk = () => (
  <Busy className="max-w-3xl mx-auto px-4 py-16 space-y-4">
    <Sk className="h-10 w-2/3" /><Sk className="aspect-video mt-6" />
    {[0, 1, 2, 3, 4].map((i) => <Sk key={i} className={cx("h-4", i % 3 === 2 ? "w-2/3" : "w-full")} style={stagger(i)} />)}
  </Busy>
);

export const BannerSk = ({ className = "h-[60vh]" }) => <Busy><Sk className={className} /></Busy>;
