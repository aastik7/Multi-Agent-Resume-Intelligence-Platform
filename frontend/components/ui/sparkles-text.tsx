/**
 * SparklesText — 21st.dev style animated sparkle text effect
 * Inspired by: https://21st.dev/magicui/sparkles-text/default
 */
"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface Sparkle {
  id: string;
  x: string;
  y: string;
  color: string;
  delay: number;
  scale: number;
  lifespan: number;
}

const DEFAULT_COLORS = ["#FFD700", "#FFA500", "#FF69B4", "#00CED1", "#7B68EE"];

function generateSparkle(colors: string[]): Sparkle {
  return {
    id: crypto.randomUUID(),
    x: `${Math.random() * 100}%`,
    y: `${Math.random() * 100}%`,
    color: colors[Math.floor(Math.random() * colors.length)],
    delay: Math.random() * 2,
    scale: Math.random() * 1 + 0.3,
    lifespan: Math.random() * 10 + 5,
  };
}

export function SparklesText({
  text,
  colors = DEFAULT_COLORS,
  className,
  sparklesCount = 10,
}: {
  text: string;
  colors?: string[];
  className?: string;
  sparklesCount?: number;
}) {
  const [sparkles, setSparkles] = useState<Sparkle[]>([]);

  useEffect(() => {
    const animationFrame = requestAnimationFrame(() => {
      const initialSparkles = Array.from(
        { length: sparklesCount },
        () => generateSparkle(colors)
      );
      setSparkles(initialSparkles);
    });

    const interval = setInterval(() => {
      setSparkles((prev) => {
        const expired = prev.find((s) => s.lifespan <= 0);
        if (expired) {
          return prev.map((s) => (s.id === expired.id ? generateSparkle(colors) : s));
        }
        return prev.map((s) => ({ ...s, lifespan: s.lifespan - 1 }));
      });
    }, 400);

    return () => {
      cancelAnimationFrame(animationFrame);
      clearInterval(interval);
    };
  }, [colors, sparklesCount]);

  return (
    <span className={cn("relative inline-block", className)}>
      <AnimatePresence>
        {sparkles.map((sparkle) => (
          <motion.span
            key={sparkle.id}
            className="pointer-events-none absolute"
            style={{ left: sparkle.x, top: sparkle.y }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: sparkle.scale }}
            exit={{ opacity: 0, scale: 0 }}
            transition={{ duration: 0.4, delay: sparkle.delay }}
          >
            <svg
              className="size-3"
              viewBox="0 0 160 160"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M80 0C80 0 84.2846 41.2925 101.496 58.504C118.707 75.7154 160 80 160 80C160 80 118.707 84.2846 101.496 101.496C84.2846 118.707 80 160 80 160C80 160 75.7154 118.707 58.504 101.496C41.2925 84.2846 0 80 0 80C0 80 41.2925 75.7154 58.504 58.504C75.7154 41.2925 80 0 80 0Z"
                fill={sparkle.color}
              />
            </svg>
          </motion.span>
        ))}
      </AnimatePresence>
      <span className="relative">{text}</span>
    </span>
  );
}
