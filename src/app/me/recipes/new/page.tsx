import type { Metadata } from "next";
import { recipeService } from "@/application/recipes";
import { UserRecipeEditor } from "@/components/user-recipe-editor";
export const metadata: Metadata = { title: "新配方" };
/** 自己創配方；?from=<配方 id> 從一個經典配方改起。 */
export default async function NewMyRecipePage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const recipes = from ? await recipeService.discover() : [];
  return <UserRecipeEditor from={recipes.find(recipe => recipe.id === from) ?? null} />;
}
