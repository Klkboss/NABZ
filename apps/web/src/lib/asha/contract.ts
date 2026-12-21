import { z } from "zod";
import { decisionSchema } from "@/lib/triage-contract";
import rawCatalog from "./catalog.json";

export const catalog = z.strictObject({
  version: z.string(), rule_version: z.string(),
  scenarios: z.array(z.strictObject({ scenario_id: z.string(), description: z.string(), decision: decisionSchema })),
}).parse(rawCatalog);
export const operationSchema = z.strictObject({
  encounter_id: z.uuidv4(), operation_id: z.uuidv4(), revision: z.number().int().min(1).max(10000),
  simulated: z.literal(true), created_at: z.iso.datetime({ precision: 3 }),
  catalog_version: z.string().max(32), rule_version: z.string().max(64), scenario_id: z.string().max(64),
  referral: z.enum(["pending", "completed", "deleted"]),
});
export const batchSchema = z.strictObject({ encounters: z.array(operationSchema).min(1).max(25) });
export const resultSchema = z.strictObject({ results: z.array(z.strictObject({
  encounter_id: z.uuidv4(), operation_id: z.uuidv4(), status: z.enum(["synced", "conflict", "unsupported"]),
})) });
export type Operation = z.infer<typeof operationSchema>;
export type Scenario = typeof catalog.scenarios[number];
export function scenarioFor(record: { scenario_id: string; rule_version: string; catalog_version: string }) {
  return record.rule_version === catalog.rule_version && record.catalog_version === catalog.version
    ? catalog.scenarios.find(s => s.scenario_id === record.scenario_id) : undefined;
}
