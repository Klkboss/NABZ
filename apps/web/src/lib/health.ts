import { z } from "zod";

const base = {
  service: z.literal("nabz-api"),
  mode: z.literal("demo"),
  version: z.string(),
};

export const backendHealthSchema = z.discriminatedUnion("status", [
  z.strictObject({ ...base, status: z.literal("ok"), database: z.literal("ready") }),
  z.strictObject({
    ...base,
    status: z.literal("degraded"),
    database: z.literal("unavailable"),
  }),
]);

export const healthSchema = z.union([
  backendHealthSchema,
  z.strictObject({ status: z.literal("unreachable") }),
]);

export type Health = z.infer<typeof healthSchema>;
