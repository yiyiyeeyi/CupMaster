import { describe, expect, it } from "vitest";
import { markLearned, readGearExtra, readLearned, readPrefs, saveGearExtra, savePrefs } from "./local-me-extras";

const memory = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }; };

describe("me extras", () => {
  it("remembers each lesson once", () => {
    const store = memory();
    markLearned("grind", store); markLearned("grind", store); markLearned("temp", store);
    expect(readLearned(store)).toEqual(["grind", "temp"]);
  });
  it("reads damaged data as nothing chosen", () => {
    const store = memory(); store.setItem("cupmaster:learned", "{"); store.setItem("cupmaster:gear-extra", "[1]");
    expect(readLearned(store)).toEqual([]); expect(readGearExtra(store)).toEqual({});
  });
  it("keeps kettle and scale", () => {
    const store = memory();
    expect(saveGearExtra({ kettle: "細口壺 0.6 L" }, store)).toBe(true);
    expect(readGearExtra(store)).toEqual({ kettle: "細口壺 0.6 L" });
  });
  it("keeps the settings switches, defaulting to nothing set", () => {
    const store = memory();
    expect(readPrefs(store)).toEqual({});
    savePrefs({ coolReminder: false }, store);
    expect(readPrefs(store)).toEqual({ coolReminder: false });
  });
});
