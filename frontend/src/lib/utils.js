import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// shadcn/ui's standard class-name helper.
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
