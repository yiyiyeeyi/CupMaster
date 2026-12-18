import type { Brew, Recipe } from "@/domain";
import { beanDisplayName } from "@/domain/beans";
import { cupTasteWords } from "@/domain/cup-tasting";
import { brewNumbers, isFreeBrew } from "@/domain/free-brew";
import { sortRecipesForExperience } from "@/domain/recipe-utils";
import type { BrewRepository } from "@/repositories/brew-repository";
import type { LocalBeanRepository } from "@/repositories/local-bean-repository";
import { beginnerRecipe } from "./quick-preparation";

/** 「沖煮」頁上的一張卡：沖過的一杯；還沒沖過的人看到的是經典配方。 */
export interface BrewCard {
  key: string; kind: "cup" | "free" | "recipe"; id: string;
  title: string; line: string; ratio: string | null;
  /** 這杯寫過的第一個感覺詞，沒寫就沒有。 */
  word: string | null; beanId: string | null; beanName: string | null;
}
export interface ShelfBag { id: string; name: string; /** 這包豆子最近那杯在第幾張，沒沖過是 null */ card: number | null; }
export interface BrewHome { cards: BrewCard[]; bags: ShelfBag[]; }

export const BREW_HOME_CUPS = 20;
const ratioOf = (dose: number | null, water: number | null) => dose && water ? `1:${Number((water / dose).toFixed(1))}` : null;
const lineOf = (first: string | null, dose: number | null, ratio: string | null, temperature: number | null) =>
  [first, dose !== null && `${dose} g`, ratio, temperature !== null && `${temperature}°`].filter(Boolean).join(" · ");

function cupCard(brew: Brew): BrewCard {
  const { dose, water, temperature } = brewNumbers(brew), ratio = ratioOf(dose, water), free = isFreeBrew(brew);
  const beanName = brew.recordDetails?.bean?.name ?? brew.recipeSnapshot.bean?.name ?? null;
  return { key: brew.id, kind: free ? "free" : "cup", id: brew.id, title: (free ? brew.recordDetails?.pouring?.method : null) ?? brew.recipeSnapshot.title,
    line: lineOf(beanName, dose, ratio, temperature), ratio, word: cupTasteWords(brew.flavorFeedback)[0] ?? null, beanId: brew.beanId ?? null, beanName };
}
function recipeCard(recipe: Recipe): BrewCard {
  const v = recipe.currentVersion, ratio = ratioOf(v.doseGrams, v.totalWaterGrams);
  return { key: recipe.id, kind: "recipe", id: recipe.id, title: v.title, line: lineOf(v.author, v.doseGrams, ratio, v.temperatureCelsius), ratio, word: null, beanId: null, beanName: null };
}

/** 最近的一杯在最前面；豆架先放最近沖過的豆子，再放還沒沖過的。 */
export function loadBrewHome(brews: BrewRepository, beans: Pick<LocalBeanRepository, "read">, recipes: Recipe[]): BrewHome {
  const cups = brews.listJournalEntries().value.slice(0, BREW_HOME_CUPS), catalog = beans.read();
  const first = beginnerRecipe(recipes), classics = first ? [first, ...sortRecipesForExperience(recipes, "beginner").filter(recipe => recipe.id !== first.id)] : recipes;
  const cards = cups.length ? cups.map(cupCard) : classics.map(recipeCard);
  const bags = (catalog.ok ? catalog.value.beans : []).filter(bean => !bean.deletedAt).map(bean => {
    const index = cards.findIndex(card => card.beanId === bean.id);
    return { id: bean.id, name: beanDisplayName(bean), card: index < 0 ? null : index };
  });
  return { cards, bags: bags.sort((a, b) => (a.card ?? Infinity) === (b.card ?? Infinity) ? 0 : (a.card ?? Infinity) - (b.card ?? Infinity)) };
}
