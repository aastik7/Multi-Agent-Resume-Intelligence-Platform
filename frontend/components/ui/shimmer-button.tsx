/**
 * ShimmerButton — 21st.dev style button with animated shimmer sweep
 * Inspired by: https://21st.dev/magicui/shimmer-button/default
 */
"use client";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string;
  shimmerSize?: string;
  borderRadius?: string;
  shimmerDuration?: string;
  background?: string;
  className?: string;
  children?: ReactNode;
}

export function ShimmerButton({
  shimmerColor = "#ffffff",
  shimmerSize = "0.05em",
  shimmerDuration = "3s",
  borderRadius = "100px",
  background = "rgba(0, 0, 0, 1)",
  className,
  children,
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      style={
        {
          "--spread": "90deg",
          "--shimmer-color": shimmerColor,
          "--radius": borderRadius,
          "--speed": shimmerDuration,
          "--cut": shimmerSize,
          "--bg": background,
        } as React.CSSProperties
      }
      className={cn(
        "group relative z-0 flex cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap border border-white/10 px-6 py-3 text-white [background:var(--bg)]",
        "transform-gpu transition-transform duration-300 ease-in-out active:translate-y-px",
        "hover:shadow-[0_0_40px_8px_rgba(120,120,255,0.25)]",
        "[border-radius:var(--radius)]",
        "before:absolute before:inset-[0] before:aspect-square before:w-full before:rotate-[-90deg] before:rounded-full before:bg-[conic-gradient(from_calc(270deg-(var(--spread)*0.5)),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))] before:opacity-100 before:[translate:0_-87.5%]",
        "before:[animation:shimmer-slide_var(--speed)_linear_infinite] before:[transform-origin:bottom_center]",
        "after:absolute after:inset-[var(--cut)] after:rounded-full after:[background:var(--bg)]",
        className
      )}
      {...props}
    >
      <span className="relative z-10 flex items-center gap-2">{children}</span>
    </button>
  );
}
