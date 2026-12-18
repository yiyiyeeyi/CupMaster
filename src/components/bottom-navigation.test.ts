import { describe, expect, it } from "vitest";
import { getActiveNavigationHref, isBottomNavigationVisible, legacyStartRedirect, safePrepareReturnTo } from "@/domain/start-navigation";
import { prepareEntryQuerySchema } from "@/domain/prepare-entry-query";
describe("Bottom Navigation route policy", () => {
  it.each([["/collection","/collection"],["/beans/one/edit","/collection"],["/discover", "/discover"], ["/recipes/r1", "/discover"], ["/journal", "/journal"], ["/journal/b1/feedback", "/journal"], ["/plans/p1", "/journal"], ["/me", "/me"], ["/brew", "/brew"], ["/brew/prepare", "/brew"], ["/brew/b1", null], ["/brew/free", null]])("maps %s to %s", (path, expected) => expect(getActiveNavigationHref(path)).toBe(expected));
  it.each(["/", "/brew/free", "/brew/b1", "/brew/b1/prepare", "/brew/b1/complete", "/recipes/r1/prepare", "/auth", "/onboarding", "/dev/demo"])("hides navigation at %s", path => expect(isBottomNavigationVisible(path)).toBe(false));
  it.each(["/recipes/r1", "/journal/b1", "/journal/b1/feedback", "/beans/one", "/me/settings", "/me/recipes", "/plans/p1"])("pushed page %s covers the tab bar like the prototype", path => expect(isBottomNavigationVisible(path)).toBe(false));
  it("shows the tab bar on the five tab roots", () => {
    expect(isBottomNavigationVisible("/journal/b1")).toBe(false);
    expect(isBottomNavigationVisible("/discover")).toBe(true);
    expect(isBottomNavigationVisible("/journal")).toBe(true);
    expect(isBottomNavigationVisible("/me")).toBe(true);
    expect(isBottomNavigationVisible("/brew")).toBe(true);
    expect(isBottomNavigationVisible("/brew/prepare")).toBe(true);
  });
  it("preserves safe Collection and Bean return routes",()=>{expect(safePrepareReturnTo("/collection")).toBe("/collection");expect(safePrepareReturnTo("/beans/id")).toBe("/beans/id");expect(safePrepareReturnTo("/brew")).toBe("/brew");expect(isBottomNavigationVisible("/collection")).toBe(true);});
  it("retains old query keys and repeated values, sanitizing only unsafe returnTo", () => {
    const url = new URL(legacyStartRedirect("/brew/prepare", { campaign: ["a", "b"], returnTo: "https://evil.test", filter: "completed" }), "https://cupmaster.local");
    expect(url.searchParams.getAll("campaign")).toEqual(["a", "b"]);
    expect(url.searchParams.get("filter")).toBe("completed"); expect(url.searchParams.get("returnTo")).toBe("/discover");
    const onboarding = new URL(legacyStartRedirect("/discover", { returnTo: "/journal?filter=preparations", tag: "a b" }, { preferences: "edit" }), "https://cupmaster.local");
    expect(onboarding.searchParams.get("returnTo")).toBe("/journal?filter=preparations");
    expect(onboarding.searchParams.get("tag")).toBe("a b"); expect(onboarding.searchParams.get("preferences")).toBe("edit");
  });
  it.each(["//evil.test", "/\\evil.test", "/brew/b1", "/journal/../auth", "/%2f%2fevil.test"])("rejects unsafe/non-origin-page return %s", value => expect(safePrepareReturnTo(value)).toBe("/discover"));
  it("rejects ambiguous seed modes and duplicate ID query values", () => {
    expect(prepareEntryQuerySchema.safeParse({ entry: "quick", preparationId: "p" }).success).toBe(false);
    expect(prepareEntryQuerySchema.safeParse({ recommendationId: "r" }).success).toBe(false);
    expect(prepareEntryQuerySchema.safeParse({ sourceBrewId: ["a", "b"] }).success).toBe(false);
    expect(prepareEntryQuerySchema.safeParse({ campaign: "a" }).success).toBe(true);
  });
});
