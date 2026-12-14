"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="wrap narrow">
    <h1>Something went wrong</h1>
    <p>Try loading this page again. If the problem continues, return to the practice library.</p>
    <button type="button" onClick={reset}>Try again</button>{" "}
    <Link className="secondary" href="/dashboard">Practice library</Link>
  </main>;
}
