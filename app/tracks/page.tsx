import type { Metadata } from "next";
import Link from "next/link";
import TrackGrid from "@/components/tracks/TrackGrid";

export const metadata: Metadata = { title: "Learning tracks · OpenFlow" };

export default function TracksPage() {
  return <main className="wrap"><h1>Learning tracks</h1><TrackGrid />
    <section className="strip">
      <div><h2>Company preparation</h2><p>Practise for TCS, Infosys, Accenture and Capgemini.</p></div>
      <Link href="/companies">Explore company guides →</Link>
    </section>
  </main>;
}
