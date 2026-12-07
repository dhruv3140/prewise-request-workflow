import { z } from "zod";
import { ACTIONS } from "./types";

export const createRequestSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(120, "Title must be at most 120 characters"),
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(2000, "Description must be at most 2000 characters"),
  })
  .strict();

export const transitionSchema = z
  .object({
    action: z.enum(ACTIONS, {
      errorMap: () => ({ message: `Action must be one of: ${ACTIONS.join(", ")}` }),
    }),
  })
  .strict();

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type TransitionInput = z.infer<typeof transitionSchema>;
