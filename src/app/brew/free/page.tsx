import { FreeBrew } from "@/components/free-brew";

/** 自己沖：沒有配方的一杯。`from` 是從「沖煮」頁的哪一杯點進來的。 */
export default async function FreeBrewPage({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = await searchParams;
  return <FreeBrew from={typeof from === "string" ? from : undefined} />;
}
