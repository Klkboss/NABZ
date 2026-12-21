import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { Encounter } from "./store";
import type { Scenario } from "./contract";

export function referralReference(id: string) { return "urn:uuid:" + id; }

export async function referralPdf(record: Encounter, scenario: Scenario) {
  const doc = new jsPDF();
  const decision = scenario.decision;
  doc.setFillColor(12, 96, 91);
  doc.rect(0, 0, 210, 42, "F");
  doc.setTextColor(255);
  doc.setFontSize(24);
  doc.text("NABZ | Referral slip", 14, 19);
  doc.setFontSize(11);
  doc.text("Team Nova  /  Fictional ASHA research demonstration", 14, 30);
  doc.setTextColor(20, 35, 45);
  doc.setFontSize(11);
  let y = 54;
  function line(value: string) {
    const lines: string[] = doc.splitTextToSize(value, 180);
    for (const text of lines) {
      if (y > 275) { doc.addPage(); y = 18; }
      doc.text(text, 14, y);
      y += 6;
    }
  }
  line("Encounter: " + record.id);
  line("Created (UTC): " + record.created_at);
  line("Catalog / rules: " + record.catalog_version + " / " + record.rule_version);
  y += 4;
  doc.setFontSize(16);
  line("Simulated urgency: " + (decision.final_urgency ?? "UNCLASSIFIED"));
  doc.setFontSize(11);
  line("Independent human review: " + (decision.human_review_required ? "Required" : "Not flagged"));
  line("Fictional age group: " + decision.age_group);
  y += 4;
  line("Confirmed fictional assessment facts");
  for (const fact of decision.confirmed_facts) {
    line(fact.symptom_id.replaceAll("_", " ") + ": " + fact.state
      + (fact.duration_hours !== null ? "; hours: " + fact.duration_hours : "")
      + (fact.severity !== null ? "; severity: " + fact.severity : ""));
  }
  if (!decision.confirmed_facts.length) line("No confirmed facts; missing information requires review.");
  line("References:");
  for (const rule of decision.matched_rules) line(rule.rule_id + " | " + rule.source.source_url);
  if (!decision.matched_rules.length) line("No matching rule. Missing information remains uncertain.");
  y += 4;
  line("Fictional research demonstration only. NABZ has no clinical validation. This slip provides no diagnosis or treatment recommendation.");
  if (y > 233) { doc.addPage(); y = 20; }
  const qr = await QRCode.toDataURL(referralReference(record.id), { margin: 4, width: 256 });
  doc.addImage(qr, "PNG", 14, y, 39, 39);
  doc.text("Opaque encounter reference only", 56, y + 19);
  return doc;
}
