import Link from "next/link";
import TrackGrid from "@/components/tracks/TrackGrid";
import styles from "./home.module.css";

// A family of curves folds the brand mark into a ribbon. Render once on the server.
function FlowRibbon() {
  return (
    <svg className={styles.ribbon} viewBox="0 -12 560 384" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="flow" x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#97a4ff" />
          <stop offset=".34" stopColor="#68d5fa" />
          <stop offset=".65" stopColor="#67f1bf" />
          <stop offset="1" stopColor="#d2ff78" />
        </linearGradient>
      </defs>
      <g transform="rotate(-13 280 180)" stroke="url(#flow)" strokeWidth="1.4">
        {Array.from({ length: 32 }, (_, i) => {
          const t = i - 16;
          return (
            <path key={i} d={`M280 ${180 + t * 2}
              C${150 + t * 3} ${-8 + t * 2} ${54 + t * 2} ${42 - t * 3} ${54 + t * 2} 180
              S${150 - t * 3} ${350 + t * 2} 280 ${180 - t * 2}
              S${506 - t * 2} ${42 + t * 3} ${506 - t * 2} 180
              S${410 + t * 3} ${350 - t * 2} 280 ${180 + t * 2}Z`} />
          );
        })}
      </g>
    </svg>
  );
}

export default function Home() {
  return (
    <main className={`wrap ${styles.home}`}>
      <section className={styles.hero}>
        <div>
          <h1>Get ready for <span>placements.</span></h1>
          <p>Practise coding, aptitude and CS fundamentals with worked solutions. Start without an account.</p>
          <div className={styles.actions}>
            <Link className="primary" href="/dashboard">
              Start practising <span aria-hidden="true">→</span>
            </Link>
            <Link className="secondary" href="/mock">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="14" r="8" />
                <path d="M9 2h6m-3 4V2m6 6 2-2m-8 8V9" />
              </svg>
              8-minute mock
            </Link>
          </div>
        </div>
        <FlowRibbon />
      </section>
      <TrackGrid />
    </main>
  );
}
