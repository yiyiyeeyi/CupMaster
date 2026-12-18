import { redirect } from "next/navigation";
import { recipeService } from "@/application/recipes";
import { BrewHome } from "@/components/brew-home";
import { legacyStartRedirect, type StartQuery } from "@/domain/start-navigation";

/** 指定了豆子、配方或某一杯的舊連結，照舊去準備頁。 */
const PREPARE_KEYS = ["entry", "beanId", "sourceBrewId", "recommendationId", "preparationId", "sharedCup", "myRecipe"];
export default async function BrewPage({ searchParams }: { searchParams: Promise<StartQuery> }) {
  const query = await searchParams;
  if (PREPARE_KEYS.some(key => query[key] !== undefined)) redirect(legacyStartRedirect("/brew/prepare", query));
  return <BrewHome recipes={await recipeService.discover()} />;
}
