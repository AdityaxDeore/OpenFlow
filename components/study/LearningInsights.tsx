"use client";
import Link from "next/link";
import { useState } from "react";
import { dailyMission, skillProfile, type PracticeAnswers } from "@/lib/learning-insights";
import styles from "./LearningInsights.module.css";

export default function LearningInsights({ answers, ready }: { answers: PracticeAnswers; ready: boolean }) {
  const [limit, setLimit] = useState(3);
  const [expanded, setExpanded] = useState(false);
  const profile = ready ? skillProfile(answers) : [];
  const mission = ready ? dailyMission(answers, limit) : [];
  const displayed = expanded ? profile : profile.slice(0, 6);
  return <>
    <section className="feedback" aria-labelledby="skill-dna-title">
      <h2 id="skill-dna-title">Skill DNA</h2>
      <p>See your current topic coverage and latest saved quiz accuracy. Coding completion is self-reported; neither measure predicts placement success.</p>
      {!ready ? <p role="status">Loading skill profile…</p> : <>
        <div className={styles.grid}>
          {displayed.map(item => <article className={styles.tile} key={item.track + ":" + item.topic}>
            <small>{item.track}</small>
            <h3>{item.topic}</h3>
            <p>{item.solved} / {item.total} solved · {item.attempted} attempted</p>
            <progress className={styles.progress} value={item.solved} max={item.total} aria-label={item.topic + " solved coverage"} />
            <p>{item.coverage}% coverage · {item.quizAccuracy === null ? "No quiz accuracy data" : item.quizAccuracy + "% latest quiz accuracy (" + item.quizAttempts + " quizzes)"}</p>
          </article>)}
        </div>
        {profile.length > 6 && <button className="secondary" type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? "Show fewer topics" : "Show all topics"}</button>}
      </>}
    </section>
    <section className="feedback" aria-labelledby="daily-mission-title">
      <h2 id="daily-mission-title">Personalised daily mission</h2>
      <p>Revisit missed quizzes first, then practise new exercises across tracks. This live queue updates with your saved answers; it is not a streak or time estimate.</p>
      <label>Exercises per session{" "}
        <select value={limit} onChange={e => setLimit(Number(e.target.value))}>
          <option value={3}>3 exercises</option>
          <option value={5}>5 exercises</option>
          <option value={10}>10 exercises</option>
        </select>
      </label>
      {!ready ? <p role="status">Loading mission…</p> : mission.length ? <ol className={styles.mission}>
        {mission.map(({question, reason}) => <li key={question.id}><Link href={"/practice/" + question.id}>{question.title}</Link><small>{question.track} · {reason}</small></li>)}
      </ol> : <p>All available exercises are solved. Revisit a topic or try a mock assessment.</p>}
    </section>
  </>;
}
