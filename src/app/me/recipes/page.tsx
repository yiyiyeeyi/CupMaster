import type { Metadata } from "next";
import { UserRecipesList } from "@/components/user-recipes-list";
export const metadata: Metadata = { title: "我的配方" };
export default function MyRecipesPage() { return <UserRecipesList />; }
