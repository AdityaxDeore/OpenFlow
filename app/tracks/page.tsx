import type { Metadata } from "next";
import TrackGrid from "@/components/tracks/TrackGrid";

export const metadata: Metadata = { title: "Learning tracks · OpenFlow" };

export default function TracksPage() {
  return <main className="wrap"><h1>Learning tracks</h1><TrackGrid /></main>;
}
