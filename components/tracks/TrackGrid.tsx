import Link from "next/link";
import { getTrackTopics, learningTracks, type LearningTrack } from "@/lib/learning-tracks";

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
    <Link className={`card learning-card track-${track.slug}`} href={`/tracks/${track.slug}`}>
      <span className="track-icon-box"><TrackIcon slug={track.slug} /></span>
      <h3>{track.title}</h3>
      <p>{track.description}</p>
      <small>{topics.length} topics · {count} exercises</small>
      <strong>Explore {track.slug === "dsa" ? "DSA" : track.title} →</strong>
    </Link>
  );
}

export default function TrackGrid() {
  return <section aria-labelledby="learning-tracks-heading" className="learning-tracks">
    <h2 id="learning-tracks-heading">Choose your learning track</h2>
    <p>Explore a subject, choose a topic and practise at your own pace.</p>
    <div className="cards">{learningTracks.map(track => <TrackCard key={track.slug} track={track} />)}</div>
  </section>;
}
