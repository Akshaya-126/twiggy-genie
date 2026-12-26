import { z } from "zod";

export const toolCallSchema = z.object({
  name: z.string().trim().min(1),
  args: z.record(z.unknown()).default({})
});

export function parseToolCall(value: unknown) {
  return toolCallSchema.parse(value);
}
