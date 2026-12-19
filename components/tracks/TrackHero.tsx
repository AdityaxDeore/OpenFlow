import Link from "next/link";
import { trackLibraryHref, type LearningTrack } from "@/lib/learning-tracks";
import { TrackIcon } from "@/components/tracks/TrackGrid";
import styles from "./TrackHero.module.css";

type Props = {
  track: LearningTrack;
  topicCount: number;
  exerciseCount: number;
};

export function TrackHero({ track, topicCount, exerciseCount }: Props) {
  const topicLabel = topicCount === 1 ? "topic" : "topics";
  const exerciseLabel = exerciseCount === 1 ? "exercise" : "exercises";

  return (
    <header className={styles.hero}>
      <div className={styles.navigation}>
        <Link className={styles.homeLink} href="/">
          <span className={styles.homeIcon}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M19 12H5m7 7-7-7 7-7" />
            </svg>
          </span>
          Back to home
        </Link>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <ol className={styles.breadcrumbList}>
            <li>
              <Link className={styles.breadcrumbLink} href="/tracks">
                Learning tracks
              </Link>
            </li>
            <li aria-hidden="true" className={styles.separator}>
              /
            </li>
            <li>
              <span aria-current="page" className={styles.current}>
                {track.title}
              </span>
            </li>
          </ol>
        </nav>
      </div>

      <div className={styles.header}>
        <span className={styles.icon}>
          <TrackIcon slug={track.slug} />
        </span>
        <div className={styles.body}>
          <p className={styles.eyebrow}>Learning track</p>
          <h1 className={styles.title}>{track.title}</h1>
          <p className={styles.description}>{track.description}</p>
          <div className={styles.meta}>
            <p className={styles.counts}>
              {topicCount} {topicLabel} <span aria-hidden="true">·</span> {exerciseCount} {exerciseLabel}
            </p>
            <Link className={styles.cta} href={trackLibraryHref(track)}>
              Open filtered practice library
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
