import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrackTopics, learningTracks, trackLibraryHref } from "@/lib/learning-tracks";
import { isDrill } from "@/lib/catalog";
import { TrackIcon } from "@/components/tracks/TrackGrid";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return learningTracks.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const track = learningTracks.find(item => item.slug === slug);
  if (!track) return { title: "Track not found · OpenFlow" };
  return { title: `${track.title} · OpenFlow`, description: track.description };
}

export default async function TrackPage({ params }: Props) {
  const { slug } = await params;
  const track = learningTracks.find(item => item.slug === slug);
  if (!track) notFound();
  const topics = getTrackTopics(track);
  const count = topics.reduce((total, topic) => total + topic.questions.length, 0);

  return (
    <main className={`wrap track-page track-${track.slug}`}>
      <Link className="back" href="/tracks">← All learning tracks</Link>
      <section className="track-hero">
        <span className="track-icon-box"><TrackIcon slug={track.slug} /></span>
        <h1>{track.title}</h1>
        <p>{track.description}</p>
        <p>{topics.length} topics · {count} exercises</p>
        <Link className="secondary" href={trackLibraryHref(track)}>Open filtered practice library →</Link>
      </section>
      <section aria-labelledby="topic-heading" className="learning-tracks">
        <h2 id="topic-heading">Explore topics</h2>
        {topics.length === 0 && <p>No exercises are available in this track yet.</p>}
        <div className="topic-grid">
          {topics.map(topic => (
            <article className="card topic-card" key={topic.title}>
              <h3>{topic.title}</h3>
              <small>{topic.questions.length} {topic.questions.length === 1 ? "exercise" : "exercises"}</small>
              <ul className="topic-exercises">
                {topic.questions.map(question => <li key={question.id}>
                  <Link href={`/practice/${question.id}`}>{question.title}</Link>
                  {isDrill(question) && <small>{question.level}</small>}
                </li>)}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
