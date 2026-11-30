"use client";

import { useLocale, useTranslations } from "next-intl";
import type { KeyboardEvent, PointerEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { num } from "@/i18n/format";

function maxScroll(): number {
  return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}

function railTop(): number {
  return window.matchMedia("(max-width: 767px)").matches ? 56 : 0;
}

/**
 * Two full-height marker rails hug the screen edges. Scrolling drives the
 * marker strips (the right one forwards, the left one counter to it); the
 * handle on the right is a real scrollbar thumb you can drag or click.
 */
export function ScrollIndicator() {
  const locale = useLocale();
  const t = useTranslations("common");
  const [percent, setPercent] = useState(0);
  const leftTicks = useRef<HTMLDivElement>(null);
  const rightTicks = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const sync = useCallback(() => {
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll()));
    setPercent((prev) => {
      const next = Math.round(progress * 100);
      return prev === next ? prev : next;
    });
  }, []);

  const scrollToClientY = useCallback((clientY: number) => {
    const top = railTop();
    const ratio = Math.min(1, Math.max(0, (clientY - top) / (window.innerHeight - top)));
    window.scrollTo({ top: ratio * maxScroll(), behavior: "auto" });
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let angle = 0;
    let target = 0;
    let lastY = window.scrollY;
    let lastTime = performance.now();
    let frame = 0;

    const onScroll = () => {
      const y = window.scrollY;
      target += (y - lastY) * 0.36;
      lastY = y;
      sync();
    };

    const tick = (now: number) => {
      const delta = Math.min(64, now - lastTime);
      lastTime = now;
      target += delta * 0.005;
      angle += (target - angle) * 0.08;
      if (rightTicks.current) {
        rightTicks.current.style.transform = `translate3d(0, ${angle % 60}px, 0)`;
      }
      if (leftTicks.current) {
        leftTicks.current.style.transform = `translate3d(0, ${(-angle * 0.7) % 60}px, 0)`;
      }
      frame = requestAnimationFrame(tick);
    };

    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", sync);
    if (!reduced) frame = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", sync);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sync]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragging.current = true;
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragging.current) scrollToClientY(event.clientY);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    dragging.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = window.innerHeight * 0.1;
    if (event.key === "ArrowDown" || event.key === "PageDown") {
      window.scrollBy({ top: step, behavior: "smooth" });
    } else if (event.key === "ArrowUp" || event.key === "PageUp") {
      window.scrollBy({ top: -step, behavior: "smooth" });
    } else if (event.key === "Home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (event.key === "End") {
      window.scrollTo({ top: maxScroll(), behavior: "smooth" });
    } else {
      return;
    }
    event.preventDefault();
  }

  return (
    <>
      <div className="scroll-edge scroll-edge-left" aria-hidden="true">
        <div ref={leftTicks} className="scroll-ticks">
          <span className="scroll-tick-minor" />
          <span className="scroll-tick-major" />
        </div>
      </div>
      <div className="scroll-edge scroll-edge-right" aria-hidden="true">
        <div ref={rightTicks} className="scroll-ticks">
          <span className="scroll-tick-minor" />
          <span className="scroll-tick-major" />
        </div>
      </div>
      <div
        className="scroll-track"
        aria-hidden="true"
        onPointerDown={(event) => scrollToClientY(event.clientY)}
      />
      <div
        className="scroll-handle"
        role="slider"
        tabIndex={0}
        aria-label={t("scrollPosition")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${num(percent, locale)}%`}
        style={{
          top: `calc(var(--scroll-top) + (100dvh - var(--scroll-top)) * ${
            percent / 100
          })`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <span className="scroll-handle-dot" aria-hidden />
        <span className="scroll-handle-percent">{num(percent, locale)}%</span>
      </div>
    </>
  );
}
