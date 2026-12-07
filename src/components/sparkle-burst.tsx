"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";

interface Spark {
  id: string;
  x: number;
  y: number;
  size: number;
  delay: number;
  rotate: number;
}

/**
 * A one-shot burst of sparks from the centre of its (relatively positioned)
 * parent. `burstId` changes on every celebration, so each completion gets a
 * fresh set of random directions and a fresh animation.
 */
export function SparkleBurst({ burstId, color }: { burstId: number; color: string }) {
  const reduceMotion = useReducedMotion();

  const sparks = useMemo<Spark[]>(() => {
    if (burstId === 0 || reduceMotion) return [];
    return Array.from({ length: 14 }, (_, i) => {
      // Spread evenly around the circle, with a little jitter so no two
      // celebrations look exactly alike.
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const distance = 16 + Math.random() * 26;
      return {
        id: Math.random().toString(36).slice(2),
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        size: 2 + Math.random() * 3.5,
        delay: Math.random() * 0.09,
        rotate: (Math.random() - 0.5) * 180,
      };
    });
  }, [burstId, reduceMotion]);

  if (sparks.length === 0) return null;

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-visible"
    >
      {sparks.map((spark, i) => (
        <motion.span
          key={spark.id}
          className="absolute top-1/2 left-1/2 block rounded-none"
          style={{
            width: spark.size,
            height: spark.size,
            marginLeft: -spark.size / 2,
            marginTop: -spark.size / 2,
            backgroundColor: i % 3 === 0 ? "var(--primary)" : color,
            boxShadow: `0 0 6px ${color}`,
          }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0, rotate: 0 }}
          animate={{
            x: spark.x,
            y: spark.y,
            opacity: [0, 1, 1, 0],
            scale: [0, 1, 0.7, 0],
            rotate: spark.rotate,
          }}
          transition={{
            duration: 0.78,
            delay: spark.delay,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      ))}
    </span>
  );
}
