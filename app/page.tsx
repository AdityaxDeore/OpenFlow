import Link from "next/link";
import TrackGrid from "@/components/tracks/TrackGrid";

export default function Home() {
  return (
    <main className="wrap">
      <section className="intro">
        <h1>
          Placement practice<span>.</span>
        </h1>
        <p>
          Work through coding problems, solve aptitude questions, and revise the
          CS concepts behind technical interviews.
        </p>
        <Link className="primary" href="/tracks">
          Start learning →
        </Link>
      </section>
      <TrackGrid />
      <section className="strip">
        <div>
          <h2>Placement mock</h2>
          <p>
            Six questions from aptitude and CS fundamentals. Eight minutes.
            Review every answer afterward.
          </p>
        </div>
        <Link className="secondary" href="/mock">
          Start a mock →
        </Link>
      </section>
    </main>
  );
}
