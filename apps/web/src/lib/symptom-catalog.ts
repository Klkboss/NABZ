import { bilingual as l, type Locale } from "@/lib/i18n";
import type { AgeGroup, Question, SymptomUpdate, Urgency } from "@/lib/triage-contract";

// The English prompts correspond exactly to the Phase 1 ontology. Hindi prompts
// are explicitly bounded to this version; unexpected prompts fall back to English.
export const symptoms = {
  severe_breathing_difficulty: {
    label: l("Extreme breathing difficulty", "साँस लेने में बहुत अधिक कठिनाई"),
    question: l(
      "Is breathing so difficult that the fictional person gasps, chokes, or cannot speak?",
      "क्या काल्पनिक व्यक्ति को साँस लेने में इतनी कठिनाई है कि वह हाँफ रहा है, घुटन हो रही है या बोल नहीं पा रहा है?",
    ),
    aliases: ["severe breathing difficulty", "extreme breathing difficulty", "gasping for breath",
      "साँस लेने में बहुत कठिनाई", "सांस लेने में बहुत कठिनाई", "saans lene mein bahut dikkat", "cannot breathe", "can't breathe", "saans nahi aa rahi", "साँस नहीं आ रही", "सांस नहीं आ रही"],
  },
  concerning_chest_pain: {
    label: l("Constricting or spreading chest pain", "सीने में कसाव या फैलता दर्द"),
    question: l(
      "Is there constricting chest pain or pain extending to an arm, neck, or jaw?",
      "क्या सीने में कसाव जैसा दर्द है या दर्द बाँह, गर्दन या जबड़े तक फैल रहा है?",
    ),
    aliases: ["constricting chest pain", "spreading chest pain", "सीने में कसाव", "seene mein kasav"],
  },
  stroke_signs: {
    label: l("Recent sudden face, arm or speech change", "हाल का अचानक चेहरा, बाँह या बोलने में बदलाव"),
    question: l(
      "Within the last 24 hours, was there sudden facial drooping, one-sided arm weakness, or difficulty speaking, including signs that have stopped?",
      "क्या पिछले 24 घंटों में चेहरे का अचानक एक ओर झुकना, एक तरफ़ की बाँह में कमजोरी या बोलने में कठिनाई हुई थी, भले ही वे संकेत अब समाप्त हो गए हों?",
    ),
    aliases: ["recent sudden facial drooping", "recent one-sided arm weakness", "हाल में चेहरे का अचानक झुकना"],
  },
  immediate_safety_risk: {
    label: l("Immediate safety danger", "तत्काल सुरक्षा खतरा"),
    question: l(
      "Is someone's life in immediate danger, or is the fictional person unable to keep themselves or another person safe?",
      "क्या किसी की जान को तत्काल खतरा है, या काल्पनिक व्यक्ति स्वयं को या किसी अन्य व्यक्ति को सुरक्षित नहीं रख पा रहा है?",
    ),
    aliases: ["immediate safety risk", "immediate safety danger", "तत्काल सुरक्षा खतरा", "turant suraksha ka khatra"],
  },
  unresponsive: {
    label: l("Collapse with abnormal response", "गिरना और सामान्य प्रतिक्रिया न देना"),
    question: l(
      "Has the fictional person collapsed and failed to respond normally?",
      "क्या काल्पनिक व्यक्ति अचानक गिर पड़ा है और सामान्य रूप से प्रतिक्रिया नहीं दे पा रहा है?",
    ),
    aliases: ["collapsed and unresponsive", "गिरने के बाद प्रतिक्रिया नहीं", "girkar jawab nahi de raha"],
  },
  abnormal_skin_colour: {
    label: l("Sudden unusual lip or skin colour", "होंठ या त्वचा के रंग में अचानक बदलाव"),
    question: l(
      "Have the lips or skin suddenly become unusually pale, bluish, or grey?",
      "क्या होंठ या त्वचा अचानक असामान्य रूप से फीकी, नीली या धूसर हो गई है?",
    ),
    aliases: ["sudden blue lips", "sudden unusually pale skin", "होंठ अचानक नीले", "honth achanak neeley"],
  },
  unusual_breathlessness: {
    label: l("New or unusual breathlessness", "नई या असामान्य साँस फूलना"),
    question: l("Is there new or unusual shortness of breath?", "क्या साँस फूलने की समस्या नई या असामान्य है?"),
    aliases: ["new shortness of breath", "unusual breathlessness", "नई साँस फूलना", "nayi saans phoolna"],
  },
  runny_nose: {
    label: l("Runny or blocked nose", "नाक बहना या बंद होना"),
    question: l("Does the fictional person have a runny or blocked nose?", "क्या काल्पनिक व्यक्ति की नाक बह रही है या बंद है?"),
    aliases: ["runny nose", "blocked nose", "stuffy nose", "नाक बहना", "नाक बह रही है", "नाक बंद", "नाक बंद है",
      "naak behna", "naak bahna", "naak beh rahi hai", "naak bah rahi hai", "naak band", "naak band hai"],
  },
  gradual_onset: {
    label: l("Gradual nasal symptom onset", "नाक के लक्षण धीरे-धीरे शुरू होना"),
    question: l("Did the nasal symptoms develop gradually?", "क्या नाक के लक्षण धीरे-धीरे शुरू हुए थे?"),
    aliases: ["gradual onset", "gradual nasal symptoms", "नाक के लक्षण धीरे धीरे शुरू हुए"],
  },
  worsening_symptoms: {
    label: l("Worsening nasal symptoms", "नाक के लक्षण बिगड़ना"),
    question: l("Are the nasal symptoms worsening?", "क्या नाक के लक्षण बिगड़ रहे हैं?"),
    aliases: ["worsening nasal symptoms", "नाक के लक्षण बढ़ रहे हैं", "naak ke lakshan badh rahe hain"],
  },
  not_improving: {
    label: l("Nasal symptoms not improving", "नाक के लक्षणों में सुधार नहीं"),
    question: l("Have the nasal symptoms failed to improve?", "क्या नाक के लक्षणों में सुधार नहीं हुआ है?"),
    aliases: ["nasal symptoms not improving", "नाक के लक्षणों में सुधार नहीं", "naak ke lakshan mein sudhar nahi"],
  },
  fever_or_chills: {
    label: l("Fever or chills", "बुखार या ठंड लगना"),
    question: l("Is there fever, feeling unusually hot, or shivering?", "क्या बुखार है, असामान्य रूप से गर्मी महसूस हो रही है या कंपकंपी हो रही है?"),
    aliases: ["fever", "chills", "बुखार", "ठंड लगना", "bukhar", "bukhaar", "thand lagna"],
  },
  chest_discomfort: {
    label: l("Chest discomfort", "सीने में तकलीफ़"),
    question: l("Is there any chest discomfort?", "क्या सीने में किसी भी तरह की तकलीफ़ है?"),
    aliases: ["chest discomfort", "chest pain", "सीने में दर्द", "सीने में तकलीफ", "seene mein dard", "chest mein dard"],
  },
  higher_risk_context: {
    label: l("Higher-risk health context", "अधिक जोखिम वाली स्वास्थ्य परिस्थिति"),
    question: l(
      "Is there pregnancy, a long-term medical condition, weakened immunity, or another known increased-risk context?",
      "क्या गर्भावस्था, लंबे समय की कोई बीमारी, कमज़ोर रोग प्रतिरोधक क्षमता या कोई अन्य ज्ञात अधिक जोखिम वाली परिस्थिति है?",
    ),
    aliases: ["higher risk context", "pregnancy", "long-term medical condition", "weakened immunity", "गर्भावस्था", "गर्भवती"],
  },
  other_symptoms: {
    label: l("Other symptoms or concerns", "अन्य लक्षण या चिंताएँ"),
    question: l(
      "Are there other symptoms or concerns beyond the facts already described?",
      "क्या पहले बताई गई जानकारी के अलावा कोई और लक्षण या चिंता है?",
    ),
    aliases: ["other symptoms", "other concerns", "अन्य लक्षण", "aur lakshan"],
  },
} as const;

export type SymptomKey = keyof typeof symptoms;
export const safetySymptomIds: SymptomKey[] = [
  "severe_breathing_difficulty", "concerning_chest_pain", "stroke_signs", "immediate_safety_risk",
  "unresponsive", "abnormal_skin_colour", "unusual_breathlessness",
];
export const commonSymptomIds: SymptomKey[] = [
  "runny_nose", "fever_or_chills", "chest_discomfort", "unusual_breathlessness",
  "severe_breathing_difficulty", "other_symptoms",
];
export const unsupportedId = "unmapped_symptom";

export function symptomLabel(id: string, locale: Locale) {
  if (Object.hasOwn(symptoms, id)) return symptoms[id as SymptomKey].label[locale];
  if (id === unsupportedId) return locale === "hi" ? "अपरिचित लक्षण" : "Unrecognised symptom";
  return locale === "hi" ? `असमर्थित लक्षण (${id})` : `Unsupported symptom (${id})`;
}

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().trim().replace(/[.?!।]+$/u, "").replace(/\s+/g, " ");
}

const phraseMap = new Map<string, SymptomKey>();
for (const [id, definition] of Object.entries(symptoms)) {
  for (const phrase of [definition.label.en, definition.label.hi, ...definition.aliases]) {
    phraseMap.set(normalize(phrase), id as SymptomKey);
  }
}

export function draftFromInput(text: string, selected: string[]): { updates: SymptomUpdate[]; unmatched: number } {
  const matched = new Set(selected);
  let unmatched = 0;
  for (const phrase of text.split(/[\n,;]+/).map(normalize).filter(Boolean)) {
    const id = phraseMap.get(phrase);
    if (id) matched.add(id);
    else unmatched += 1;
  }
  const updates: SymptomUpdate[] = [...matched].map((symptom_id) => ({ symptom_id, answer: "yes" }));
  if (unmatched) updates.push({ symptom_id: unsupportedId, answer: "unsure" });
  return { updates, unmatched };
}

const detailQuestions = {
  age_group: l("Which age group applies to the fictional person?", "काल्पनिक व्यक्ति किस आयु वर्ग में है?"),
  duration_hours: l("How many hours have the nasal symptoms lasted?", "नाक के लक्षण कितने घंटों से हैं?"),
  severity: l("How severe are the reported nasal symptoms?", "बताए गए नाक के लक्षण कितने गंभीर हैं?"),
};

export function localizeQuestion(question: Question, locale: Locale) {
  if (locale === "en") return { text: question.prompt, fallback: false };
  const translation = question.kind === "answer"
    ? (question.symptom_id && Object.hasOwn(symptoms, question.symptom_id)
      ? symptoms[question.symptom_id as SymptomKey].question : null)
    : detailQuestions[question.kind];
  if (translation && translation.en === question.prompt) return { text: translation.hi, fallback: false };
  return { text: question.prompt, fallback: true };
}

export const ageLabels = {
  unknown: l("Unsure / unknown", "निश्चित नहीं / अज्ञात"),
  child: l("Child (under 18)", "बच्चा (18 वर्ष से कम)"),
  adult_18_64: l("Adult (18–64)", "वयस्क (18–64 वर्ष)"),
  older_adult: l("Older adult (65+)", "वरिष्ठ वयस्क (65+ वर्ष)"),
} satisfies Record<AgeGroup, ReturnType<typeof l>>;

export const urgencyLabels = {
  EMERGENCY: l("Emergency", "आपातकाल"),
  URGENT: l("Urgent", "तत्काल"),
  SOON: l("Soon", "जल्द"),
  SELF_CARE: l("Self-care", "स्व-देखभाल"),
} satisfies Record<Urgency, ReturnType<typeof l>>;

export const reasonLabels: Record<string, ReturnType<typeof l>> = {
  MISSING_INFORMATION: l("Relevant facts remain unanswered", "आवश्यक जानकारी अभी अनुत्तरित है"),
  UNCERTAIN_INFORMATION: l("A reported fact or age is uncertain", "बताई गई जानकारी या आयु अनिश्चित है"),
  CONFLICTING_INFORMATION: l("Reported facts conflict", "बताई गई जानकारी परस्पर विरोधी है"),
  UNSUPPORTED_SYMPTOM: l("Unsupported symptom identifier", "असमर्थित लक्षण पहचानकर्ता"),
  UNSUPPORTED_POPULATION: l("Population outside the supported low-risk pattern", "समर्थित कम-जोखिम पैटर्न से बाहर का आयु वर्ग"),
  OUTSIDE_SUPPORTED_PATTERN: l("No supported pattern matched", "समर्थित पैटर्न मेल नहीं खाया"),
  HIGHER_RISK_CONTEXT: l("Higher-risk context reported", "अधिक जोखिम वाली परिस्थिति बताई गई"),
  OTHER_CONCERNS: l("Other concerns require review", "अन्य चिंताओं की समीक्षा आवश्यक है"),
  PROVIDER_UNAVAILABLE: l("Configured provider unavailable", "कॉन्फ़िगर की गई सेवा अनुपलब्ध है"),
  SAFETY_CORRECTION: l("A reported safety sign was corrected", "बताए गए सुरक्षा संकेत में सुधार हुआ"),
  RETAINED_ESCALATION: l("Earlier safety escalation remains active", "पहले की सुरक्षा तात्कालिकता सक्रिय है"),
  DETERMINISTIC_RULE_MATCH: l("A deterministic rule matched", "नियतात्मक नियम मेल खाया"),
  ELIGIBLE_PROVIDER_ESCALATION: l("An eligible provider escalated urgency", "योग्य सेवा ने तात्कालिकता बढ़ाई"),
  RETAINED_SAFETY_ESCALATION: l("Earlier safety escalation was retained", "पहले की सुरक्षा तात्कालिकता बनाए रखी गई"),
  SELF_CARE_WITHHELD: l("Self-care category withheld", "स्व-देखभाल श्रेणी रोक दी गई"),
  NO_ELIGIBLE_URGENCY: l("The engine abstained from assigning urgency", "इंजन ने तात्कालिकता तय नहीं की"),
  HUMAN_REVIEW_REQUIRED: l("Human review required", "मानव समीक्षा आवश्यक है"),
};
