import type { Locale } from "../i18n";

export type InstrumentId = "phq9" | "gad7";
export type Score = 0 | 1 | 2 | 3;
export type Severity = "minimal" | "mild" | "moderate" | "moderatelySevere" | "severe";

export const scores = [0, 1, 2, 3] as const;
export const instrumentVersion = "wellbeing-instruments.v1";
export const attribution = "Developed by Drs. Robert L. Spitzer, Janet B.W. Williams, Kurt Kroenke and colleagues, with an educational grant from Pfizer Inc. No permission required to reproduce, translate, display or distribute.";

type Form = {
  prompt: string;
  items: readonly string[];
  responses: readonly [string, string, string, string];
  source: string;
  impact?: { prompt: string; responses: readonly [string, string, string, string] };
};

const englishResponses = ["Not at all", "Several days", "More than half the days", "Nearly every day"] as const;

// Source-published questionnaire text. Preserve wording, order and response scales.
// The layout and checkbox instructions are adapted to one item per screen.
export const forms: Record<InstrumentId, Record<Locale, Form>> = {
  phq9: {
    en: {
      source: "https://www.apa.org/depression-guideline/patient-health-questionnaire.pdf",
      prompt: "Over the last 2 weeks, how often have you been bothered by any of the following problems?",
      responses: englishResponses,
      items: [
        "Little interest or pleasure in doing things",
        "Feeling down, depressed, or hopeless",
        "Trouble falling or staying asleep, or sleeping too much",
        "Feeling tired or having little energy",
        "Poor appetite or overeating",
        "Feeling bad about yourself — or that you are a failure or have let yourself or your family down",
        "Trouble concentrating on things, such as reading the newspaper or watching television",
        "Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual",
        "Thoughts that you would be better off dead or of hurting yourself in some way",
      ],
      impact: {
        prompt: "If you checked off any problems, how difficult have these problems made it for you to do your work, take care of things at home, or get along with other people?",
        responses: ["Not difficult at all", "Somewhat difficult", "Very difficult", "Extremely difficult"],
      },
    },
    hi: {
      source: "https://www.leprosy-information.org/media/1391/download#page=26",
      prompt: "पिछले 2 सप्ताहों में, आप इन समस्याओं में से किसी से भी कितनी बार परेशान रहे/रही हैं?",
      responses: ["बिल्कुल नहीं", "कई दिन", "आधे से अधिक दिन", "लगभग हर दिन"],
      items: [
        "कुछ करने में बहुत कम दिलचस्पी या मज़ा आना",
        "उदास, अवसादग्रस्त या निराश महसूस करना",
        "नींद आने या सोये रहने में परेशानी, या फिर बहुत अधिक सोना",
        "थकान महसूस करना या बहुत कम ऊर्जा होना",
        "भूख कम लगना या ज़्यादा खाना",
        "अपने बारे में बुरा महसूस करना - या ऐसा महसूस करना कि आप नाकाम इंसान हैं और आपने खुद को और अपने परिवार को नीचा दिखाया है",
        "अखबार पढ़ने या टेलीविज़न देखने जैसी चीज़ों पर ध्यान देने में परेशानी",
        "इतना धीमे चलना-फिरना या बोलना कि लोगों का ध्यान जाये? या इसका उल्टा - इतना अस्थिर या बेचैन होना कि आप सामान्य से काफी ज़्यादा हिलते-डुलते और चलते-फिरते रहे हैं",
        "ऐसे विचार कि आप मर जाते तो अच्छा होता या किसी ढंग से खुद को नुकसान पहुंचाना",
      ],
      impact: {
        prompt: "अगर आपने किन्हीं समस्याओं पर निशान लगाया है, तो बतायें कि इन समस्याओं ने आपके लिए काम करना, घर पर चीज़ों की देखभाल करना, या दूसरे लोगों के साथ मेल-जोल रखना कितना मुश्किल किया है?",
        responses: ["बिल्कुल मुश्किल नहीं", "थोड़ा-बहुत मुश्किल", "बहुत मुश्किल", "बेहद मुश्किल"],
      },
    },
  },
  gad7: {
    en: {
      source: "https://aims.uw.edu/sites/default/files/GAD-7_English_0.pdf",
      prompt: "Over the last 2 weeks, how often have you been bothered by the following problems?",
      responses: englishResponses,
      items: [
        "Feeling nervous, anxious or on edge",
        "Not being able to stop or control worrying",
        "Worrying too much about different things",
        "Trouble relaxing",
        "Being so restless that it is hard to sit still",
        "Becoming easily annoyed or irritable",
        "Feeling afraid as if something awful might happen",
      ],
    },
    hi: {
      source: "https://www.steps2wellbeing.co.uk/_document/content/page_section/gad7_hindi_for_india_769.pdf",
      prompt: "पिछले 2 सप्ताहों के दौरान, आप निम्नलिखित समस्याओं से कितनी बार परेशान हुए ?",
      responses: ["बिल्कुल नहीं", "कई दिनों तक", "आधे से ज्यादा दिनों तक", "लगभग रोज़ाना"],
      items: [
        "बेचैनी, चिंता या तनाव महसूस करना",
        "चिंता रोकने या नियंत्रित कर सकने में असफल रहना",
        "विभिन्न चीज़ों के लिए बहुत ज्यादा चिंता करना",
        "आराम करने मे परेशानी",
        "इतनी ज्यादा बेचैनी, कि स्थिर बैठना मुश्किल हो जाता है",
        "आसानी से चिढ़ना या खिजना",
        "डर महसूस होना कि शायद कुछ बहुत बुरा हो सकता है",
      ],
    },
  },
};

export const instrumentIds = ["phq9", "gad7"] as const;
export const instrumentNames: Record<InstrumentId, string> = { phq9: "PHQ-9", gad7: "GAD-7" };
export const itemCounts: Record<InstrumentId, number> = { phq9: 9, gad7: 7 };
export const scoringSources: Record<InstrumentId, string> = {
  phq9: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1495268/",
  gad7: "https://depts.washington.edu/psychres/wordpress/wp-content/uploads/2017/09/gad7_ref.pdf",
};

export function isScore(value: unknown): value is Score {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

export function scoreQuestionnaire(instrument: InstrumentId, answers: readonly unknown[]) {
  if (answers.length !== itemCounts[instrument]) return null;
  let total = 0;
  for (const value of answers) {
    if (!isScore(value)) return null;
    total += value;
  }
  const severity: Severity = total < 5 ? "minimal" : total < 10 ? "mild" : total < 15 ? "moderate"
    : instrument === "phq9" && total < 20 ? "moderatelySevere" : "severe";
  return { total, maximum: itemCounts[instrument] * 3, severity };
}
