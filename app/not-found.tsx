import Link from "next/link";

export default function NotFound() {
  return <main className="wrap narrow">
    <h1>Page not found</h1>
    <p>This page or exercise may have moved. Return to the library to continue practising.</p>
    <Link className="primary" href="/dashboard">Open practice library</Link>
  </main>;
}
