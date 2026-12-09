import { recipeSchema } from "@/domain";
import type { Recipe } from "@/domain";
import fourSixMethodTrace from "../../../tools/pour-trace/samples/4-6-method.json";

const createdAt = "2026-07-15T00:00:00.000Z";
const rawRecipes = [
  { id: "gentle-start", title: "溫柔入門", description: "兩段注水、節奏從容，第一次沖也不容易失手。", author: "CupMaster", dose: 15, water: 240, temp: 92, grind: "中研磨，像細砂", dripper: "V60 02", time: 165, difficulty: "beginner", roast: ["medium_light", "medium"], steps: [["悶蒸", 45, 40, "spiral", "讓粉全部濕透，等一下。"], ["主要注水", 240, 90, "spiral", "慢慢注到目標水量。"]] },
  { id: "v60-balanced-three-pour", title: "平衡 V60", description: "標準悶蒸加三段穩定注水，乾淨又平衡。", author: "經典沖法", dose: 15, water: 250, temp: 93, grind: "中細研磨", dripper: "V60 02", time: 180, difficulty: "easy", roast: ["light", "medium_light"], steps: [["悶蒸", 45, 40, "spiral", "均勻濕透所有粉。", { start: "開始悶蒸，均勻潤濕所有咖啡粉。", details: [{ id: "bloom-check", atSeconds: 15, message: "檢查邊緣是否還有乾粉。" }], end: "悶蒸完成，準備第一次注水。" }], ["第一段", 120, 35, "spiral", "小圈由內往外繞。", { start: "開始第一次注水，使用小圈向外繞。", details: [{ id: "steady-stream", atSeconds: 15, message: "保持細而穩定的水流。" }], end: "第一次注水完成，讓液面稍微下降。" }], ["第二段", 185, 35, "spiral", "維持液面高度。", { start: "開始第二次注水，維持液面高度。", details: [{ id: "kettle-height", atSeconds: 15, message: "保持穩定的水壺高度。" }], end: "第二次注水完成。" }], ["最後一段", 250, 35, "center", "靠近中心輕輕收尾。", { start: "開始最後注水，靠近中心輕柔注入。", details: [{ id: "ease-flow", atSeconds: 15, message: "接近目標水量時放慢水流。" }], end: "注水完成，等待咖啡滴濾結束。" }]] },
  { id: "center-focus", title: "中心注水", description: "從中心注水、少擾動，喝起來更圓潤厚實。", author: "CupMaster", dose: 16, water: 240, temp: 91, grind: "中研磨", dripper: "平底濾杯", time: 170, difficulty: "easy", roast: ["medium", "medium_dark"], steps: [["悶蒸", 48, 40, "center", "從中心注水，再輕輕搖一下。"], ["中心注水", 150, 50, "center", "保持細而穩的水柱。"], ["收尾", 240, 45, "center", "繼續在中心注到目標水量。"]] },
  { id: "quick-morning", title: "快速早晨", description: "一次悶蒸、一次連續注水，忙的早上也來得及。", author: "經典沖法", dose: 12, water: 200, temp: 92, grind: "中細研磨", dripper: "錐形濾杯", time: 125, difficulty: "beginner", roast: ["medium_light", "medium"], steps: [["悶蒸", 36, 30, "spiral", "很快地讓粉全部濕透。"], ["連續注水", 200, 60, "continuous", "不要停，平順地一路注完。"]] },
  { id: "clarity-pulse", title: "清澈分段", description: "五段精準的小量注水，給想追求乾淨度的老手。", author: "社群沖法", dose: 18, water: 300, temp: 95, grind: "中細研磨，看流速再調", dripper: "V60 02", time: 210, difficulty: "advanced", roast: ["light"], steps: [["悶蒸", 54, 45, "spiral", "濕透後搖一次。"], ["第一段", 110, 25, "spiral", "穩定地繞圈注水。"], ["第二段", 165, 25, "spiral", "讓液面稍微下降。"], ["第三段", 230, 25, "center", "在中心注水，減少擾動。"], ["最後一段", 300, 25, "center", "輕輕收尾，等它濾完。"]] },
  { id: "four-six-method", title: "4:6 法", description: "五段注水的教學配方，每一段都有注水路線可以跟。", author: "CupMaster", dose: 20, water: 300, temp: 92, grind: "中細研磨", dripper: "V60 02", time: 210, difficulty: "easy", roast: ["light", "medium_light", "medium"], steps: [["第一段 · 50 g", 50, 40, "spiral", "照著光點注水至 50 g；等待粉床下降，再開始下一段。"], ["第二段 · 120 g", 120, 50, "spiral", "沿光點注水至 120 g；等待粉床下降，再開始下一段。"], ["第三段 · 180 g", 180, 40, "spiral", "沿光點注水至 180 g；等待粉床下降，再開始下一段。"], ["第四段 · 240 g", 240, 30, "spiral", "沿光點注水至 240 g；等待粉床下降，再開始下一段。"], ["最後一段 · 300 g", 300, 50, "spiral", "沿光點注水至 300 g，等待咖啡濾乾。"]] },
] as const;

export const recipeFixtures: Recipe[] = rawRecipes.map((item) => recipeSchema.parse({
  id: item.id, type: "official", publishedAt: createdAt,
  currentVersion: {
    id: `${item.id}-v1`, recipeId: item.id, version: 1, title: item.title, description: item.description,
    method: "pour_over", author: item.author, doseGrams: item.dose, totalWaterGrams: item.water,
    temperatureCelsius: item.temp, grindDescription: item.grind, dripper: item.dripper,
    expectedTimeSeconds: item.time, difficulty: item.difficulty, roastSuitability: [...item.roast], createdAt,
    steps: item.steps.map(([title, targetWaterGrams, durationSeconds, pattern, instruction, guidance], index) => ({ id: `${item.id}-step-${index + 1}`, order: index + 1, title, targetWaterGrams, durationSeconds, pattern, instruction, ...(guidance && { guidance }), ...(item.id === "four-six-method" && fourSixMethodTrace.steps[index] && { pourPath: fourSixMethodTrace.steps[index].pourPath }) })),
  },
}));
