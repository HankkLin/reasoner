import { z } from "zod";

export const identifier = z.string().min(1).max(64).regex(/^[^\x00-\x1f\x7f]+$/)
  .refine(s => s.trim() === s && s.isWellFormed());
