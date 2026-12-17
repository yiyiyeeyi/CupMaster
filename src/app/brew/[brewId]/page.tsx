import { LegacyPreparationGate } from "@/components/preparation-migration";
import { LiveBrewDraft } from "@/components/live-brew-draft";
import { BrewPhotoGrabber } from "@/components/brew-photo-grabber";
import { BrewVideoRecorder } from "@/components/brew-video-recorder";
export default async function LiveBrewPage({ params }: { params: Promise<{ brewId: string }> }) { return <LegacyPreparationGate brewId={(await params).brewId}><LiveBrewDraft brewId={(await params).brewId} /><BrewPhotoGrabber brewId={(await params).brewId} /><BrewVideoRecorder brewId={(await params).brewId} /></LegacyPreparationGate>; }
