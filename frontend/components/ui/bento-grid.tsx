/**
 * BentoGrid + BentoCard — 21st.dev style bento grid layout
 * Inspired by: https://21st.dev/serafimcloud/feature-section-with-bento-grid/default
 */
"use client";
import { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function BentoGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid w-full auto-rows-[minmax(180px,auto)] grid-cols-3 gap-4", className)}>
      {children}
    </div>
  );
}

export function BentoCard({
  name,
  className,
  background,
  Icon,
  description,
  children,
  colSpan = 1,
  rowSpan = 1,
}: {
  name: string;
  className?: string;
  background?: ReactNode;
  Icon?: React.ElementType;
  description?: string;
  children?: ReactNode;
  colSpan?: number;
  rowSpan?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className={cn(
        "group relative col-span-1 row-span-1 flex flex-col justify-between overflow-hidden rounded-xl",
        "bg-white/[0.03] border border-white/10",
        "shadow-[0_0_0_1px_rgba(255,255,255,0.05)_inset]",
        "transition-all duration-300",
        "hover:border-white/20 hover:bg-white/[0.05] hover:shadow-[0_8px_32px_rgba(0,0,0,0.4)]",
        `col-span-${colSpan} row-span-${rowSpan}`,
        className
      )}
    >
      {/* Background element */}
      <div className="pointer-events-none absolute inset-0">{background}</div>

      <div className="relative z-10 flex flex-col gap-1 p-6">
        {Icon && (
          <Icon className="h-10 w-10 origin-left text-neutral-400 transition-all duration-300 ease-in-out group-hover:scale-75" />
        )}
        <h3 className="text-xl font-semibold text-white">{name}</h3>
        {description && (
          <p className="max-w-lg text-sm text-neutral-400">{description}</p>
        )}
      </div>

      {children && <div className="relative z-10 p-6">{children}</div>}

      {/* Hover shimmer overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
    </motion.div>
  );
}
