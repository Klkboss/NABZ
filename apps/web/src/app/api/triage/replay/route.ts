import { readLocalJson, RequestRejected } from "@/lib/local-request";
import { backendJson, noStoreJson, serviceUnavailable } from "@/lib/triage-backend";
import {
  replayRequestSchema, replayResponseSchema, scenarioCatalogSchema,
  sessionCreatedSchema, turnResponseSchema,
  type ExpectedTurn, type TurnResponse,
} from "@/lib/triage-contract";

function equalIds(actual: string[], expected: string[]) {
  return [...actual].sort().join("\n") === [...expected].sort().join("\n");
}

function matches(expected: ExpectedTurn, status: number, observed: TurnResponse | null) {
  if (status !== expected.http_status) return false;
  if (expected.http_status !== 200) return observed === null;
  if (!observed) return false;
  const decision = observed.decision;
  return decision.final_urgency === expected.final_urgency
    && decision.human_review_required === expected.human_review_required
    && observed.conversation_state === expected.conversation_state
    && equalIds(decision.matched_rules.map((rule) => rule.rule_id), expected.matched_rule_ids)
    && equalIds(decision.retained_rule_matches.map((rule) => rule.rule_id), expected.retained_rule_ids)
    && expected.required_review_reasons.every((reason) => decision.review_reasons.includes(reason));
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await readLocalJson(request, 2048); }
  catch (error) {
    if (error instanceof RequestRejected) return noStoreJson({ detail: error.message }, error.status);
    return noStoreJson({ detail: "Invalid scenario selection" }, 422);
  }
  const selection = replayRequestSchema.safeParse(body);
  if (!selection.success) return noStoreJson({ detail: "Invalid scenario selection" }, 422);
  try {
    const result = await backendJson("/demo/scenarios");
    if (result.status !== 200) return serviceUnavailable();
    const catalog = scenarioCatalogSchema.parse(result.json);
    const selected = selection.data;
    const scenarios = selected.kind === "suite"
      ? catalog.scenarios : catalog.scenarios.filter((scenario) => scenario.scenario_id === selected.scenario_id);
    if (scenarios.length === 0) return noStoreJson({ detail: "Scenario unavailable" }, 404);

    const cases = [];
    for (const scenario of scenarios) {
      const created = await backendJson("/sessions", scenario.session);
      if (created.status !== 201) return serviceUnavailable();
      const session = sessionCreatedSchema.parse(created.json);
      let revision: number = session.revision;
      const turns = [];
      for (const turn of scenario.turns) {
        // Only server-owned fictional fixture requests can exercise invalid-input cases.
        const actual = await backendJson("/triage/turn", {
          ...turn.request, session_id: session.session_id, expected_revision: revision,
        });
        const observed = actual.status === 200 ? turnResponseSchema.parse(actual.json) : null;
        if (observed) {
          if (observed.session_id !== session.session_id || observed.revision !== revision + 1) {
            return serviceUnavailable();
          }
          revision = observed.revision;
        }
        turns.push({
          expected: turn.expected, actual_status: actual.status,
          passed: matches(turn.expected, actual.status, observed), observed,
        });
        if (actual.status !== turn.expected.http_status) break;
      }
      cases.push({
        scenario_id: scenario.scenario_id,
        passed: turns.length === scenario.turns.length && turns.every((turn) => turn.passed),
        turns,
      });
    }
    return noStoreJson(replayResponseSchema.parse({ dataset_version: catalog.dataset_version, cases }));
  } catch {
    return serviceUnavailable();
  }
}
