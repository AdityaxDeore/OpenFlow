import Link from "next/link";
import { guides } from "./guides";
import styles from "./companies.module.css";

export const metadata = { title: "Company preparation · OpenFlow" };

export default function Companies() {
  return <main className="wrap">
    <Link href="/tracks">← Learning tracks</Link>
    <h1>Company preparation</h1>
    <p>Choose a target, work through six exercises and try a timed round. Finish by rehearsing a project or technical explanation out loud.</p>
    <p>These independent OpenFlow guides use original practice material. Your recruitment invitation is the authority on eligibility, rounds and timings.</p>
    <div className={styles.grid}>
      {guides.map((g, i) => <Link className={styles.tile} href={"/companies/" + g.slug} key={g.slug}>
        <small>0{i + 1} / 04</small>
        <h2>{g.name}</h2>
        <p>{g.focus}</p>
        <strong>Open guide →</strong>
      </Link>)}
    </div>
  </main>;
}
