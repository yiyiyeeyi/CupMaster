import { describe, expect, it } from "vitest";
import type { Brew } from "@/domain";
import type { BeanRecord } from "@/domain/beans";
import { recipeFixtures } from "@/data/fixtures/recipes";
import { emptyFreeBrewNotes } from "@/domain/free-brew-notes";
import { LocalBrewRepository } from "@/repositories/local-brew-repository";
import { createBrewDraft, createQuickPrepareDefaults } from "./brew-factory";
import { createFreeBrewDraft } from "./free-brew";
import { loadBrewHome } from "./brew-home";

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() { return this.data.size; }
  clear() { this.data.clear(); }
  getItem(key: string) { return this.data.get(key) ?? null; }
  key(index: number) { return [...this.data.keys()][index] ?? null; }
  removeItem(key: string) { this.data.delete(key); }
  setItem(key: string, value: string) { this.data.set(key, value); }
}
const time = (hour: number) => new Date(Date.UTC(2026, 11, 18, hour)).toISOString();
const bean = (id: string, deletedAt?: string): BeanRecord => ({ id, name: `豆 ${id}`, createdAt: time(0), updatedAt: time(0), ...(deletedAt && { deletedAt }) }) as BeanRecord;
const beans = (...records: BeanRecord[]) => ({ read: () => ({ ok: true as const, value: { beans: records } }) }) as Parameters<typeof loadBrewHome>[1];
const finished = (brew: Brew, hour: number, extra: Partial<Brew> = {}): Brew => ({ ...brew, executionStatus: "completed", recordStatus: "saved", startedAt: time(hour), completedAt: time(hour), updatedAt: time(hour), actualTotalTimeSeconds: 150, ...extra });

describe("brew home", () => {
  it("shows classic recipes to someone who has never brewed, the easiest first", () => {
    const home = loadBrewHome(new LocalBrewRepository(new MemoryStorage()), beans(), recipeFixtures);
    expect(home.cards).toHaveLength(recipeFixtures.length);
    expect(home.cards[0]).toMatchObject({ kind: "recipe", id: "gentle-start", line: "CupMaster · 15 g · 1:16 · 92°", word: null });
    expect(home.bags).toEqual([]);
  });
  it("puts the latest cup first and never makes up numbers for a free brew", () => {
    const repository = new LocalBrewRepository(new MemoryStorage()), recipe = recipeFixtures[0];
    repository.createDraft(finished(createBrewDraft(recipe, createQuickPrepareDefaults(recipe)), 1, { beanId: "a" }));
    repository.createDraft(finished(createFreeBrewDraft(), 2, { beanId: "b" }));
    const home = loadBrewHome(repository, beans(bean("never"), bean("a"), bean("gone", time(3)), bean("b")), recipeFixtures);
    expect(home.cards.map(card => [card.kind, card.line])).toEqual([["free", ""], ["cup", "15 g · 1:16 · 92°"]]);
    expect(home.bags.map(bag => [bag.id, bag.card])).toEqual([["b", 0], ["a", 1], ["never", null]]);
    expect(emptyFreeBrewNotes().dose).toBeNull();
  });
});
