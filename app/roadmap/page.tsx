import Link from "next/link";
import Roadmap from "./Roadmap";

export const metadata = { title: "Preparation roadmap · OpenFlow" };

export default function RoadmapPage() {
  return <main className="wrap narrow">
    <h1>Your study plan</h1>
    <p><Link href="/readiness">Readiness assessment and latest report</Link></p>
    <Roadmap />
  </main>;
}
