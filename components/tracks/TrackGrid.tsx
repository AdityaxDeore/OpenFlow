import Link from "next/link";
import { getTrackTopics, learningTracks, type LearningTrack } from "@/lib/learning-tracks";
import styles from "./TrackGrid.module.css";

export function TrackIcon({ slug }: { slug: LearningTrack["slug"] }) {
  return (
    <svg className="track-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {slug === "dsa" ? <>
        <path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16" />
      </> : slug === "aptitude" ? <>
        <rect x="5" y="2" width="14" height="20" rx="2" />
        <path d="M8 6h8M8 11h2m4 0h2M8 15h2m4 0h2M8 19h2m4 0h2" />
      </> : <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
      </>}
    </svg>
  );
}

export function TrackCard({ track }: { track: LearningTrack }) {
  const topics = getTrackTopics(track);
  const count = topics.reduce((total, topic) => total + topic.questions.length, 0);

  return (
    <Link
      className={`${styles.card} track-${track.slug}`}
      href={`/tracks/${track.slug}`}
    >
      <div className={styles.cardTop}>
        <span className={styles.iconBox}>
          <TrackIcon slug={track.slug} />
        </span>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M5 19 19 5M6 5h13v13" />
        </svg>
      </div>

      <h3>{track.title}</h3>
      <p>{track.description}</p>

      <div className={styles.counts}>
        <span>{topics.length} topics</span>
        <span>{" · "}</span>
        <span>{count} exercises</span>
      </div>

      <div className={styles.cta}>
        <span>Explore track</span>
        <span className={styles.arrow} aria-hidden="true">→</span>
      </div>
    </Link>
  );
}

export default function TrackGrid() {
  return (
    <section aria-labelledby="learning-tracks-heading" className="learning-tracks">
      <h2 id="learning-tracks-heading">Choose your learning track</h2>
      <div className={styles.grid}>
        {learningTracks.map(track => (
          <TrackCard key={track.slug} track={track} />
        ))}
      </div>
    </section>
  );
}
