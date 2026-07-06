/**
 * TextReveal — 21st.dev style word-by-word text reveal on scroll
 * Inspired by: https://21st.dev/magicui/text-reveal/default
 */
"use client";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";

export function WordFadeIn({
  words,
  delay = 0.15,
  className,
}: {
  words: string;
  delay?: number;
  className?: string;
}) {
  const wordArray = words.split(" ");

  return (
    <motion.h1
      className={cn("font-bold tracking-[-0.02em]", className)}
      initial="hidden"
      animate="visible"
    >
      {wordArray.map((word, i) => (
        <motion.span
          key={i}
          className="inline-block mr-[0.25em]"
          variants={{
            hidden: { opacity: 0, y: 12, filter: "blur(8px)" },
            visible: { opacity: 1, y: 0, filter: "blur(0px)" },
          }}
          transition={{ delay: i * delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {word}
        </motion.span>
      ))}
    </motion.h1>
  );
}
