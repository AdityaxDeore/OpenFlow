"use client";

import { useEffect, useState } from "react";
import styles from "./branded-loader.module.css";

export default function BrandedLoader() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const LOAD_FALLBACK_MS = 3000;

    let frame = 0;
    let exit = 0;
    let fallback = 0;
    let done = false;

    const start = performance.now();

    const finish = () => {
      if (done) return;
      done = true;

      window.removeEventListener("load", finish);
      window.clearTimeout(fallback);
      cancelAnimationFrame(frame);

      setProgress(100);
      exit = window.setTimeout(() => setVisible(false), 180);
    };

    const tick = (now: number) => {
      if (done) return;

      // Visual readiness animation, not measured network progress.
      setProgress(
        Math.min(
          95,
          Math.floor(95 * (1 - Math.exp(-(now - start) / 900)))
        )
      );

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    // Dismiss as soon as the normal readiness boundary is reached.
    if (document.readyState === "complete") {
      finish();
    } else {
      window.addEventListener("load", finish, { once: true });

      // A stalled nonessential resource must not block usable UI forever.
      fallback = window.setTimeout(finish, LOAD_FALLBACK_MS);
    }

    return () => {
      done = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(fallback);
      window.clearTimeout(exit);
      window.removeEventListener("load", finish);
    };
  }, []);
  if (!visible) return null;
  return (
    <div className={styles.overlay} data-testid="branded-loader" data-ready={progress === 100} aria-hidden={progress === 100}>
      <svg width="90" height="90" viewBox="0 0 64 64" aria-hidden="true">
        <g fill="none" strokeWidth="5" strokeLinecap="round">
          <circle className={styles.outer} cx="32" cy="32" r="26" stroke="#818CF8" strokeDasharray="127.1 36.3" />
          <circle className={styles.middle} cx="32" cy="32" r="17" stroke="#5EEAD4" strokeDasharray="83.1 23.7" />
          <circle className={styles.inner} cx="32" cy="32" r="8" stroke="#BEF264" strokeDasharray="39.1 11.2" />
        </g>
      </svg>
      <div className={styles.brand}>OpenFlow<span>.</span></div>
      <div className={styles.tagline}>Learn. Practice. Evolve.</div>
      <div className={styles.percent}>{progress}%</div>
      <div className={styles.track} role="progressbar" aria-label="Loading OpenFlow" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div style={{ width: progress + "%" }} /></div>
      <div className={styles.message}>{progress === 100 ? "Ready." : "Preparing your learning workspace..."}</div>
    </div>
  );
}
