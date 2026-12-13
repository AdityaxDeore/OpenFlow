import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalog, getExerciseById, getNextExerciseId } from "@/lib/catalog";
import Exercise from "./exercise";

export function generateStaticParams() {
  return catalog.map(({ id }) => ({ id }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const q = getExerciseById(id);
  if (!q) notFound();
  return { title: `${q.title} | OpenFlow` };
}

export default async function Practice({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const q = getExerciseById(id);
  if (!q) notFound();
  return <Exercise key={q.id} q={q} next={getNextExerciseId(q.id)} />;
}
