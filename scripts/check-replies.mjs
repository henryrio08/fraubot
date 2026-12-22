// Optional live smoke check. Uses provider credits; never runs with npm test.
// Run: node scripts/check-replies.mjs [minimal|low|medium] [model]
// Credentials stay server-side and never appear in the report.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { buildPayload, consumeEvents, validResult, validateInput } from "../lib/assist.mjs";
import { replyLengthProfile } from "../lib/reply-length.mjs";

const effort = process.argv[2];
if (effort && !["minimal", "low", "medium"].includes(effort)) throw new Error("Choose minimal, low or medium reasoning.");
const local = existsSync(".dev.vars") ? parseEnv(readFileSync(".dev.vars", "utf8")) : {};
const key = process.env.MODEL_API_KEY || local.MODEL_API_KEY;
if (!key) throw new Error("Set MODEL_API_KEY in the environment or ignored .dev.vars file.");
const model = process.argv[3] || process.env.META_TEXT_MODEL || local.META_TEXT_MODEL || "muse-ember-1.0";
if (!["muse-ember-1.0", "muse-ember-1.1", "muse-spark-1.3", "muse-wonder-1.0"].includes(model)) throw new Error("Choose a documented Muse text model.");
const cases = [
  { text: "Was habt ihr am Wochenende gemacht?", mode: "funny", humorStyle: "dry" },
  { text: "Warum hast du deine Hausaufgaben nicht gemacht?", mode: "funny", humorStyle: "dry" },
  { text: "Was ist der Unterschied zwischen Dativ und Akkusativ?", mode: "funny", humorStyle: "dry" },
  { text: "Wenn du eine Superkraft hättest, welche wäre das?", mode: "funny", humorStyle: "chaos" },
  { text: "Wir machen heute eine Gruppenarbeit. Wer arbeitet mit wem?", mode: "funny", humorStyle: "chaos" },
  { text: "Beschreibe dein Lieblingsessen und erkläre, warum du es magst.", mode: "funny", humorStyle: "dry" },
  { text: "Was hast du gestern gemacht?", mode: "natural", level: "A1" },
  { text: "Warum lernst du Deutsch?", mode: "natural", level: "A2" },
];
const reports = [];
async function check(item) {
  const payload = buildPayload(validateInput({ ...item, length: "short" }), model);
  if (effort) payload.reasoning.effort = effort;
  const start = performance.now();
  try {
    const response = await fetch("https://api.meta.ai/v1/responses", { method: "POST", signal: AbortSignal.timeout(30000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify(payload) });
    if (!response.ok || !response.body) return { ...item, error: `Provider status ${response.status}` };
    let text = "", completed = false;
    await consumeEvents(response.body, event => {
      if (event.type === "response.output_text.delta") text += event.delta;
      if (event.type === "response.completed") completed = true;
    });
    const result = JSON.parse(text);
    const words = result.german?.trim().split(/\s+/).length || 0;
    const { min, max } = replyLengthProfile(item.mode, "short");
    return { ...item, result, words, inRange: words >= min && words <= max, valid: completed && validResult(result), milliseconds: Math.round(performance.now() - start) };
  } catch { return { ...item, error: "Live check interrupted or returned incomplete JSON." }; }
}
for (let i = 0; i < cases.length; i += 2) {
  const batch = await Promise.all(cases.slice(i, i + 2).map(check));
  reports.push(...batch);
  for (const report of batch) console.log(JSON.stringify(report));
}
mkdirSync(".sites-runtime", { recursive: true });
writeFileSync(`.sites-runtime/reply-checks-${model}-${effort || "default"}.json`, JSON.stringify({ model, effort: effort || "mode default", checkedAt: new Date().toISOString(), reports }, null, 2));
if (reports.some(r => r.error || !r.valid || !r.inRange)) process.exitCode = 1;
