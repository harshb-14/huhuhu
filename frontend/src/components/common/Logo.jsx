// Transparent-background logo; `light` swaps to the white-wordmark version for dark surfaces.
export default function Logo({ className = "h-10", light = false, eager = false }) {
  const src = light ? "/logo-light-sm.webp" : "/logo-sm.webp";
  return (
    <img data-instant src={src} srcSet={light ? undefined : "/logo-sm.webp 1x, /logo.webp 2x"} alt="HuHuHu" width="320" height="186"
      loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} decoding="async" className={`${className} w-auto select-none`} draggable="false" />
  );
}
