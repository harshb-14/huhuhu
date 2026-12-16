import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Radix modals treat a tap on a toast (e.g. "Undo") as an outside click and close; pass as onInteractOutside to keep them open.
export const ignoreToastTaps = (e) => { if (e.target?.closest?.("[data-sonner-toast]")) e.preventDefault(); };
