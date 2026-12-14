import { catalog, type Question } from "./catalog";

export const learningTracks = [
  { slug: "dsa", track: "DSA", title: "Data Structures & Algorithms", description: "Build problem-solving skills with coding exercises, Python reference solutions and complexity analysis." },
  { slug: "aptitude", track: "Aptitude", title: "Aptitude", description: "Develop quantitative, logical and verbal reasoning with worked answers." },
  { slug: "cs-fundamentals", track: "CS fundamentals", title: "CS Fundamentals", description: "Prepare for technical interviews with database, networking, operating system and programming concepts." },
] as const;

export type LearningTrack = (typeof learningTracks)[number];

export function getTrackTopics(track: LearningTrack) {
  const groups = new Map<string, Question[]>();
  for (const question of catalog) {
    if (question.track !== track.track) continue;
    const group = groups.get(question.topic) ?? [];
    group.push(question);
    groups.set(question.topic, group);
  }
  return Array.from(groups, ([title, questions]) => ({ title, questions }));
}

export function trackLibraryHref(track: LearningTrack) {
  return "/dashboard?" + new URLSearchParams({ track: track.track }).toString();
}
