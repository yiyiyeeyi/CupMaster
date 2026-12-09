import type { Metadata } from "next";
import { UserRecipeEditor } from "@/components/user-recipe-editor";
export const metadata: Metadata = { title: "我的配方" };
export default async function EditMyRecipePage({ params }: { params: Promise<{ recipeId: string }> }) {
  const { recipeId } = await params;
  return <UserRecipeEditor recipeId={decodeURIComponent(recipeId)} />;
}
