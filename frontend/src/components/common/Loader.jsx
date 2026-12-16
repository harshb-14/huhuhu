// Shown while a page loads: the HuHuHu mascot blinking on a loop (animated GIF, no text).
export default function Loader({ full = false }) {
  return (
    <div data-testid="page-loader" role="status" aria-label="Loading" className={`grid place-items-center ${full ? "min-h-[100svh]" : "min-h-[60vh]"}`}>
      <img src="/mascot-loader.gif" alt="" width="96" height="47" className="w-24 h-auto select-none" draggable="false" />
    </div>
  );
}
