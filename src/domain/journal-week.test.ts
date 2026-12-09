import { describe, expect, it } from "vitest";
import { journalTimeOfDay, journalWeek, journalWeeks } from "./journal-week";

describe("journal week strip", () => {
  it("runs Monday to Sunday and counts cups per day", () => {
    const today = new Date(2026, 11, 3, 10); // Thursday
    const week = journalWeek(today, [new Date(2026, 11, 1, 8).toISOString(), new Date(2026, 11, 3, 8).toISOString(), new Date(2026, 11, 3, 20).toISOString(), new Date(2026, 10, 20).toISOString()]);
    expect(week.map(day => day.day)).toEqual([30, 1, 2, 3, 4, 5, 6]);
    expect(week.map(day => day.weekday).join("")).toBe("一二三四五六日");
    expect(week.map(day => day.count)).toEqual([0, 1, 0, 2, 0, 0, 0]);
    expect(week.find(day => day.today)?.day).toBe(3);
    expect(week.filter(day => day.future).map(day => day.day)).toEqual([4, 5, 6]);
  });
  it("starts the week on the previous Monday when today is Sunday", () => {
    expect(journalWeek(new Date(2026, 11, 6), [])[0].day).toBe(30);
  });
  it("says the time of day in words", () => {
    expect(journalTimeOfDay(new Date(2026, 11, 3, 8, 40))).toBe("早上 8:40");
    expect(journalTimeOfDay(new Date(2026, 11, 3, 21, 5))).toBe("晚上 9:05");
  });
  it("lays out the last four weeks, oldest first, keeping today and the future marked", () => {
    const today = new Date(2026, 11, 9, 10);
    const weeks = journalWeeks(today, [new Date(2026, 10, 20, 8).toISOString()]);
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0].date.getDate()).toBe(16);
    expect(weeks[0].find(day => day.day === 20)?.count).toBe(1);
    expect(weeks[3].find(day => day.today)?.day).toBe(9);
    expect(weeks[3].filter(day => day.future).map(day => day.day)).toEqual([10, 11, 12, 13]);
    expect(weeks[2].some(day => day.today || day.future)).toBe(false);
  });
});
