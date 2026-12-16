import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { festOf, FX_COLOURS } from "@/lib/fest";

// Gentle falling decorations for the active festival (snow, sparkles, colour, hearts...). Decorative only.
export default function FestFx({ count = 14 }) {
  const { config } = useStore();
  const { fx } = festOf(config);
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({
    left: `${(i * 97) % 100}%`, delay: `${-((i * 1.7) % 9)}s`, dur: `${7 + ((i * 3) % 6)}s`, dx: `${((i % 5) - 2) * 18}px`, scale: 0.6 + ((i * 7) % 5) / 10,
  })), [count]);
  if (!fx) return null;
  const colours = FX_COLOURS[fx];
  return (
    <div className="fest-fx" aria-hidden="true" data-testid="fest-fx">
      {bits.map((b, i) => (
        <i key={i} className={`fx-${fx}`} style={{ left: b.left, animationDelay: b.delay, animationDuration: b.dur, "--dx": b.dx, scale: String(b.scale), background: colours ? colours[i % colours.length] : undefined }} />
      ))}
    </div>
  );
}
