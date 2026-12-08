import { BrewTasting } from "@/components/brew-tasting";

export default async function BrewCompletePage({ params, searchParams }: { params: Promise<{ brewId: string }>; searchParams: Promise<{ edit?: string }> }) {
  const [{ brewId }, query] = await Promise.all([params, searchParams]);
  return <BrewTasting brewId={brewId} edit={query.edit === "1"} />;
}
