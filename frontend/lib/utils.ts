/**
 * Utility: cn() — merge tailwind classes safely (from shadcn/ui pattern used on 21st.dev)
 */
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
