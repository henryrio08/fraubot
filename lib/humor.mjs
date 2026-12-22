import reference from "../data/humor-reference.json" with { type: "json" };

const defaults = ["h22", "h05", "h20", "h24", "h11", "h14"];

// Only reviewed, original German examples enter the system prompt. Source
// excerpts, social-media text, URLs, and commenter data are never injected.
export function selectHumorExamples(text) {
  const query = String(text || "").normalize("NFC").toLocaleLowerCase("de").replace(/\s+/g, " ");
  const relevant = reference.examples.map((example, position) => ({
    example, position, score: example.triggers.reduce((n, term) => n + (query.includes(term) ? 1 : 0), 0),
  })).filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.position - b.position).slice(0, 3).map(item => item.example);
  const selected = [...relevant];
  for (const id of defaults) {
    if (selected.length >= 5) break;
    const example = reference.examples.find(example => example.id === id);
    if (example && !selected.some(selected => selected.id === id)) selected.push(example);
  }
  return selected;
}

export function humorCalibration(text) {
  return selectHumorExamples(text).map(example => `${example.question} → ${example.reply}`).join("\n");
}

// Only an exact question (optionally preceded by "Leute,") can select a
// reviewed line. Similar words alone must never replace the actual question.
const questionKey = text => String(text || "").normalize("NFC").toLocaleLowerCase("de")
  .replace(/^\s*leute[,!\s]+/, "").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
export function matchingHumorLine(text, style = "dry") {
  const example = reference.examples.find(e => questionKey(e.question) === questionKey(text));
  return style === "chaos" ? example?.chaos_reply : example?.reply;
}
