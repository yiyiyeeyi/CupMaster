import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LearnLesson } from "@/components/learn-lesson";
import { LEARN_TOPICS, type LearnKey } from "@/components/learn-topics";

const find = (key: string) => LEARN_TOPICS.find(topic => topic.key === key);
export function generateStaticParams() { return LEARN_TOPICS.map(topic => ({ topic: topic.key })); }
export async function generateMetadata({ params }: { params: Promise<{ topic: string }> }): Promise<Metadata> { const topic = find((await params).topic); return { title: topic ? topic.title : "學手沖" }; }
export default async function LearnPage({ params }: { params: Promise<{ topic: string }> }) {
  const topic = find((await params).topic);
  if (!topic) notFound();
  return <LearnLesson topic={topic.key as LearnKey} />;
}
