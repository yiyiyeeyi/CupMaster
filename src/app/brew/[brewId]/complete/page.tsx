import { BrewTasting } from "@/components/brew-tasting";

export default async function BrewCompletePage({ params }: { params: Promise<{ brewId: string }> }) {
  const { brewId } = await params;
  return <BrewTasting brewId={brewId} />;
}
