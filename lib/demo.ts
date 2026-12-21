import { demoReply } from "./demo-replies.mjs";
import type { ResponseLength } from "./reply-length.mjs";

export type Mode = "natural" | "fluent" | "funny" | "gibberish";
export type Answer = { translation: string; german: string; english: string; note: string };
export const samples = [
  { text: "Leute, was habt ihr am Wochenende gemacht?", translation: "Everyone, what did you do at the weekend?", },
  { text: "Warum ist es wichtig, eine Fremdsprache zu lernen?", translation: "Why is it important to learn a foreign language?", },
  { text: "Wenn ihr eine Superkraft haben könntet, welche wäre das?", translation: "If you could have a superpower, which one would it be?", },
];
export function demoAnswer(index: number, mode: Mode, length?: ResponseLength, humorStyle = "dry"): Answer {
  const sample = samples[index % samples.length];
  return {
    translation: sample.translation, ...demoReply(index, mode, length, humorStyle),
    note: mode === "gibberish" ? "Invented words with no literal meaning. This is not real German." : mode === "fluent" ? "Deliberately academic parody. For everyday speech, try a Normal reply and save that pattern." : [
      "For past events, use habe + a participle at the end: Ich habe geschlafen (I slept). Gehen uses sein: Ich bin gegangen (I went).",
      "To give a purpose, use damit (so that). In a damit clause the conjugated verb goes at the end: damit ich Deutsch verstehe.",
      "For an imaginary situation, use würde + an infinitive: Ich würde gern teleportieren (I would like to teleport).",
    ][index % samples.length],
  };
}
