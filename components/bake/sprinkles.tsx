"use client";
import { useEffect } from "react";

const COLORS = ["#ff7fae", "#4fc7a2", "#9d83f0", "#f2b93b", "#52b4ec", "#ff9466", "#fff4ec"];

/** Throw a handful of sprinkles from a point on screen. Does nothing for visitors who asked for less motion. */
export function burstSprinkles(x: number, y: number, n = 18) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < n; i++) {
    const bit = document.createElement("i");
    bit.className = "burst-bit";
    bit.style.left = `${x - 6}px`;
    bit.style.top = `${y - 2}px`;
    bit.style.background = COLORS[i % COLORS.length];
    document.body.appendChild(bit);
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.8, v = 36 + Math.random() * 62;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v - 34, spin = (Math.random() - 0.5) * 620;
    bit.animate(
      [
        { transform: `translate(0,0) rotate(${a}rad)`, opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${spin * 0.6}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx * 1.2}px,${dy + 96}px) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: 640 + Math.random() * 360, easing: "cubic-bezier(.2,.65,.45,1)", fill: "forwards" },
    ).onfinish = () => bit.remove();
  }
}

/** Anything marked [data-sprinkle] throws sprinkles when it is pressed (mouse, finger or keyboard). */
export function SprinkleBursts() {
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-sprinkle]");
      if (!el) return;
      const r = el.getBoundingClientRect();
      burstSprinkles(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
    };
    document.addEventListener("click", on, true);
    return () => document.removeEventListener("click", on, true);
  }, []);
  return null;
}
