import { z } from "zod";
export const prepareEntryQuerySchema = z.object({
  beanId:z.string().min(1).optional(),
  sourceBrewId: z.string().min(1).optional(), recommendationId: z.string().min(1).optional(), preparationId: z.string().min(1).optional(),
  entry: z.literal("quick").optional(), returnTo: z.string().optional(),
  /** 用別人公開的一杯來準備：只是起點，存進來的是你自己的一杯。 */
  sharedCup: z.uuid().optional(),
}).superRefine((value, context) => {
  if ((value.preparationId && value.sourceBrewId) || (value.recommendationId && !value.sourceBrewId) || (value.entry && (value.sourceBrewId || value.preparationId)) || (value.sharedCup && (value.sourceBrewId || value.preparationId || value.entry))) {
    context.addIssue({ code: "custom", message: "請使用單一準備入口。" });
  }
});
