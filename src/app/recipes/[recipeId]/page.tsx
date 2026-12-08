import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { recipeService } from "@/application/recipes";
import { RecipeDetail } from "@/components/recipe-detail";
type Props = { params: Promise<{ recipeId: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const recipe = await recipeService.detail((await params).recipeId); return { title: recipe?.currentVersion.title ?? "找不到配方" }; }
export default async function RecipeDetailPage({ params }: Props) {
  const recipe = await recipeService.detail((await params).recipeId);
  if (!recipe) notFound();
  return <RecipeDetail recipe={recipe} />;
}
