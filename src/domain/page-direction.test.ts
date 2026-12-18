import { describe, expect, it } from "vitest";
import { directionFor } from "./page-direction";

describe("directionFor", () => {
  it("treats switching between tab roots as a tab change", () => {
    expect(directionFor("/discover", "/journal")).toBe("tab");
    expect(directionFor("/me", "/brew")).toBe("tab");
  });
  it("goes in when opening something deeper", () => {
    expect(directionFor("/discover", "/recipes/gentle-start")).toBe("push");
    expect(directionFor("/me", "/me/recipes")).toBe("push");
    expect(directionFor("/brew", "/brew/free")).toBe("push");
    expect(directionFor("/discover", "/brew/prepare")).toBe("push");
    expect(directionFor("/me/recipes", "/me/recipes/new")).toBe("push");
  });
  it("comes back out when returning to a shallower page or a tab root", () => {
    expect(directionFor("/recipes/gentle-start", "/discover")).toBe("pop");
    expect(directionFor("/me/recipes/new", "/me/recipes")).toBe("pop");
    expect(directionFor("/me/settings", "/me")).toBe("pop");
    expect(directionFor("/brew/prepare", "/brew")).toBe("pop");
  });
  it("does nothing for the same page", () => {
    expect(directionFor("/journal", "/journal")).toBeNull();
  });
});
