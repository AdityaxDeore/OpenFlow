"use client";

import { useEffect, useRef } from "react";
import FlowMark from "./flow-mark";
import styles from "./home.module.css";

const pairs = [
  ["dsa", "Reverse a linked list", "next = cur.next"],
  ["apt", "120 m in 6 seconds", "20 × 3.6 = 72 km/h"],
  ["cs", "TCP connection setup", "SYN, SYN-ACK, ACK"],
  ["dsa", "Merge sort complexity", "O(n log n)"],
  ["apt", "Compound annually", "A = P(1 + r)ⁿ"],
  ["cs", "Count rows in SQL", "SELECT COUNT(*) FROM t"],
  ["dsa", "Two sum in O(n)", "target - x in seen"],
  ["apt", "Fill in 6 h and 8 h", "1/6 + 1/8 = 7/24 per h"],
  ["cs", "Fix process starvation", "Aging raises priority"],
  ["dsa", "Binary search, 10⁶ items", "At most 20 comparisons"],
  ["apt", "Two sixes on fair dice", "1/6 × 1/6 = 1/36"],
  ["cs", "Shared by threads", "Process heap"],
  ["dsa", "Detect a list cycle", "Slow × 1, fast × 2"],
  ["apt", "Mean speed, equal legs", "2ab ÷ (a + b)"],
  ["cs", "Unstaged changes", "git diff"],
  ["dsa", "Queue removal order", "First in, first out"],
  ["apt", "25% off ₹800", "800 × 0.75 = ₹600"],
  ["cs", "Resolve a hostname", "DNS lookup"],
] as const;

// Both layers use the same deterministic layout, including during hydration.
function Field({ answers }: { answers: boolean }) {
  return (
    <div className={answers ? styles.answers : styles.questions}>
      {Array.from({ length: 16 }, (_, row) => (
        <div className={styles.row} key={row}>
          {Array.from({ length: 9 }, (_, col) => {
            const [track, prompt, answer] = pairs[(row * 5 + col * 7) % pairs.length];
            return <span key={col} className={styles[track]}>{answers ? answer : prompt}</span>;
          })}
        </div>
      ))}
    </div>
  );
}

export default function Spotlight() {
  const field = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = field.current!;
    const hero = layer.parentElement!;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = window.matchMedia("(max-width: 760px)");
    let visible = false;
    let frame = 0;
    let last = 0;
    let pointer: { clientX: number; clientY: number } | null = null;

    function position() {
      if (!pointer) return;
      const box = layer.getBoundingClientRect();
      layer.style.setProperty("--x", pointer.clientX - box.left + "px");
      layer.style.setProperty("--y", pointer.clientY - box.top + "px");
    }

    function follow(event: PointerEvent) {
      // Reduced motion disables automatic animation, never direct mouse input.
      if (event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      pointer = { clientX: event.clientX, clientY: event.clientY };
      position();
      hero.dataset.logoCursor = "true";
    }

    function animate(now: number) {
      frame = requestAnimationFrame(animate);
      if (now - last < 30) return;
      last = now;
      const t = now / 1000;
      const x = narrow.matches ? 50 + 18 * Math.sin(t * .5) : 75 + 8 * Math.sin(t * .5);
      const y = 50 + (narrow.matches ? 4 : 20) * Math.sin(t * .37);
      layer.style.setProperty("--x", x.toFixed(2) + "%");
      layer.style.setProperty("--y", y.toFixed(2) + "%");
    }

    function sync() {
      cancelAnimationFrame(frame);
      pointer = null;
      delete hero.dataset.logoCursor;
      layer.style.removeProperty("--x");
      layer.style.removeProperty("--y");
      if (visible && !document.hidden && !motion.matches) {
        frame = requestAnimationFrame(animate);
      }
    }

    function motionChanged() {
      if (!pointer) sync();
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible || !pointer) sync();
    });
    observer.observe(hero);
    hero.addEventListener("pointerenter", follow);
    hero.addEventListener("pointermove", follow);
    hero.addEventListener("pointerleave", sync);
    hero.addEventListener("pointercancel", sync);
    window.addEventListener("blur", sync);
    window.addEventListener("scroll", position);
    window.addEventListener("resize", position);
    motion.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      hero.removeEventListener("pointerenter", follow);
      hero.removeEventListener("pointermove", follow);
      hero.removeEventListener("pointerleave", sync);
      hero.removeEventListener("pointercancel", sync);
      window.removeEventListener("blur", sync);
      window.removeEventListener("scroll", position);
      window.removeEventListener("resize", position);
      motion.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <div ref={field} className={styles.field} aria-hidden="true">
      <div className={styles.surface}>
        <Field answers={false} />
        <Field answers />
      </div>
      <FlowMark className={styles.lens} />
    </div>
  );
}
