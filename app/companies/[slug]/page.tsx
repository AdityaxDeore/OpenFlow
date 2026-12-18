import Link from "next/link";
import { notFound } from "next/navigation";
import { guides } from "../guides";
import Practice from "../Practice";
import styles from "../companies.module.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const guide = guides.find(g => g.slug === slug);
  return { title: (guide?.name ?? "Company") + " preparation · OpenFlow" };
}

export default async function Company({ params }: Props) {
  const { slug } = await params;
  const guide = guides.find(g => g.slug === slug);
  if (!guide) notFound();
  return <main className={"wrap narrow " + styles.page}>
    <Link href="/companies">← All companies</Link>
    <h1>{guide.name} preparation</h1>
    <section className={styles.panel}>
      <small>Employer guidance · Checked 18 December 2026</small>
      <p>{guide.scope}</p>
      <a href={guide.url}>{guide.source} ↗</a>
    </section>
    <p>OpenFlow chose the topics and timings below. The questions are original practice material. Check your invitation for the actual selection process.</p>
    <Practice key={slug} guide={guide} />
    <h2>03 · Rehearse an interview answer</h2>
    <p className="prompt">{guide.interview}</p>
    <p>Speak for two minutes, then check your answer against these points.</p>
    <ul>{guide.checklist.map(item => <li key={item}>{item}</li>)}</ul>
    <Link href="/mistakes">Review your practice mistakes →</Link>
  </main>;
}
