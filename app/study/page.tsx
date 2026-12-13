import type { Metadata } from "next";
import StudyTools from "./study-tools";

export const metadata: Metadata = { title: "Study tools | OpenFlow" };

export default function StudyPage() {
  return <StudyTools />;
}
