import { describe, expect, it } from "vitest";
import { parseSpokenBrew, spokenNumber } from "./spoken-brew";

const beans = [{ id: "b1", name: "衣索比亞 古吉" }, { id: "b2", name: "Kenya AA" }];
describe("spoken brew", () => {
  it.each([["20", 20], ["二十", 20], ["十五", 15], ["九十二", 92], ["三百", 300], ["三百二", 320], ["三百零二", 302], ["兩百四十", 240], ["十五點五", 15.5], ["十八半", 18.5], ["二二", null]])("reads %s", (text, value) => expect(spokenNumber(text)).toBe(value));
  it.each([
    ["衣索比亞，二十克，九十二度，三段式", { bean: { id: "b1", name: "衣索比亞 古吉" }, dose: 20, temperature: 92, method: "三段式" }],
    ["粉20克水300克水溫92度", { dose: 20, water: 300, temperature: 92 }],
    ["300克水20克粉一次倒完", { dose: 20, water: 300, method: "一次倒完" }],
    ["水三百 粉二十 中细", { dose: 20, water: 300, grindSize: "中細" }],
    ["kenya aa C40 24格 V60 四六法", { bean: { id: "b2", name: "Kenya AA" }, grinderSetting: "C40 24 格", dripper: "V60", method: "四六法" }],
    ["瓜地馬拉磨粗一點", { bean: { id: null, name: "瓜地馬拉" }, grindSize: "粗" }],
  ])("%s", (text, expected) => expect(parseSpokenBrew(text, beans)).toEqual(expected));
  it.each(["今天天氣不錯", "", "70 克", "第二段繞圈"])("does not guess from %s", text => expect(parseSpokenBrew(text, beans)).toEqual({}));
});
