import { LegacyPreparationGate } from "@/components/preparation-migration";
import { DraftPrepareForm } from "@/components/draft-prepare-form";
import { recipeService } from "@/application/recipes";
export default async function Page({params}:{params:Promise<{brewId:string}>}){const{brewId}=await params;const recipes=await recipeService.discover();return <LegacyPreparationGate brewId={brewId}><DraftPrepareForm brewId={brewId} recipes={recipes}/></LegacyPreparationGate>}
