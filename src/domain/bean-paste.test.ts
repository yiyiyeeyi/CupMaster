import { describe, expect, it } from "vitest";
import { parseBeanText } from "./bean-paste";

describe("parseBeanText", () => {
  it("splits a shop description into fields", () => {
    expect(parseBeanText("衣索比亞 古吉 罕貝拉 Buku\n處理法：日曬\n品種：Heirloom 原生種\n海拔：2100–2300m\n烘焙度：淺焙\n烘焙日：2026/12/05\n風味：藍莓、茉莉花、紅茶")).toEqual({
      name: "衣索比亞 古吉 罕貝拉 Buku", process: "日曬", variety: "Heirloom 原生種", altitude: "2100–2300m", roastLevel: "淺焙", roastDate: "2026-12-05", flavors: "藍莓, 茉莉花, 紅茶", origin: "衣索比亞",
    });
  });
  it("reads English labels", () => {
    const f = parseBeanText("Kenya Kiambu AA\nRoaster: Simple Kaffa\nProcess: Washed\nVariety: SL28, SL34\nTasting notes: blackcurrant, grapefruit\nRoasted on 2026.12.1");
    expect(f).toMatchObject({ name: "Kenya Kiambu AA", roaster: "Simple Kaffa", process: "Washed", variety: "SL28, SL34", flavors: "blackcurrant, grapefruit", roastDate: "2026-12-01", origin: "Kenya" });
  });
  it("leaves what it cannot read empty", () => {
    expect(parseBeanText("烘焙日：下週")).toEqual({});
    expect(parseBeanText("")).toEqual({});
  });
});
