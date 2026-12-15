"use client";

import { useEffect, useRef } from "react";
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
    let moved = -Infinity;
    let x = 75, y = 50, targetX = x, targetY = y;

    function follow(event: PointerEvent) {
      if (event.pointerType === "touch" || motion.matches || narrow.matches) return;
      const box = layer.getBoundingClientRect();
      targetX = 100 * (event.clientX - box.left) / box.width;
      targetY = 100 * (event.clientY - box.top) / box.height;
      moved = performance.now();
    }

    function animate(now: number) {
      frame = requestAnimationFrame(animate);
      if (now - last < 30) return;
      last = now;
      if (narrow.matches || now - moved > 2500) {
        const t = now / 1000;
        targetX = narrow.matches ? 50 + 18 * Math.sin(t * .5) : 75 + 8 * Math.sin(t * .5);
        targetY = 50 + (narrow.matches ? 4 : 20) * Math.sin(t * .37);
      }
      x += (targetX - x) * .22;
      y += (targetY - y) * .22;
      layer.style.setProperty("--x", x.toFixed(2) + "%");
      layer.style.setProperty("--y", y.toFixed(2) + "%");
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !motion.matches) {
        frame = requestAnimationFrame(animate);
      } else {
        layer.style.removeProperty("--x");
        layer.style.removeProperty("--y");
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(layer);
    hero.addEventListener("pointermove", follow);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      hero.removeEventListener("pointermove", follow);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <div ref={field} className={styles.field} aria-hidden="true">
      <Field answers={false} />
      <Field answers />
      <svg className={styles.lens} viewBox="-34 -34 68 68" fill="none" strokeWidth="6" strokeLinecap="round">
        <circle r="28.5" stroke="var(--violet)" strokeDasharray="139.3 39.8" />
        <circle r="18" stroke="var(--teal)" strokeDasharray="88 25.1" />
        <circle r="8" stroke="var(--lime)" strokeDasharray="39.1 11.2" />
      </svg>
    </div>
  );
}
