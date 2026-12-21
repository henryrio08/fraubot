/** @typedef {{ streak: number, attempts: number, correct: number, dueAt: number, lastAt: number }} Review */
/** @typedef {{ id: string, german: string, english: string, note: string, source: string, review: Review }} StudyCard */
/** @typedef {{ version: 1, progress: Record<string, Review>, cards: StudyCard[] }} StudyState */

export const STUDY_STORAGE_KEY = "fraubot-study-v1";
export const MAX_CARDS = 100;
const intervals = [10 * 60_000, 86_400_000, 3 * 86_400_000, 7 * 86_400_000, 14 * 86_400_000];
export const emptyReview = () => ({ streak: 0, attempts: 0, correct: 0, dueAt: 0, lastAt: 0 });
/** @returns {StudyState} */
export const emptyStudy = () => ({ version: 1, progress: {}, cards: [] });

/** @param {Review | undefined} previous @param {boolean} correct @param {number} [now] @returns {Review} */
export function reviewAnswer(previous, correct, now = Date.now()) {
  const old = previous || emptyReview();
  const streak = correct ? Math.min(old.streak + 1, intervals.length) : 0;
  return { streak, attempts: old.attempts + 1, correct: old.correct + Number(correct), lastAt: now,
    dueAt: now + (correct ? intervals[streak - 1] : 60_000) };
}

/** @param {unknown} value @returns {value is Review} */
function validReview(value) {
  if (!value || typeof value !== "object") return false;
  const r = /** @type {Review} */ (value);
  return [r.streak, r.attempts, r.correct, r.dueAt, r.lastAt].every(n => Number.isSafeInteger(n) && n >= 0)
    && r.streak <= intervals.length && r.correct <= r.attempts;
}
/** Recover bounded, explicitly shaped data instead of trusting browser storage. @param {unknown} value @returns {StudyState} */
export function restoreStudy(value) {
  if (!value || typeof value !== "object") return emptyStudy();
  const data = /** @type {StudyState} */ (value);
  if (data.version !== 1) return emptyStudy();
  const progress = Object.fromEntries(Object.entries(data.progress && typeof data.progress === "object" ? data.progress : {})
    .filter(([id, r]) => /^[a-z][a-z0-9-]{0,79}$/.test(id) && validReview(r)).slice(0, 300));
  const cards = Array.isArray(data.cards) ? data.cards.filter(c => c && typeof c.id === "string" && c.id.length <= 100
    && typeof c.german === "string" && !!c.german.trim() && c.german.length <= 5000
    && typeof c.english === "string" && !!c.english.trim() && c.english.length <= 5000
    && typeof c.note === "string" && c.note.length <= 5000 && typeof c.source === "string" && c.source.length <= 2500
    && validReview(c.review)).slice(0, MAX_CARDS).map(c => ({ id: c.id, german: c.german, english: c.english, note: c.note, source: c.source, review: c.review })) : [];
  return { version: 1, progress, cards: cards.filter((card, i) => cards.findIndex(c => c.id === card.id) === i) };
}

/** Due mistakes first, then unseen material, then the earliest future review.
 * @template {{id: string}} T
 * @param {T[]} items @param {Record<string, Review>} progress @param {number} [now] @param {number} [limit]
 * @returns {T[]} */
export function reviewQueue(items, progress, now = Date.now(), limit = 5) {
  const priority = item => {
    const r = progress[item.id];
    return !r ? 1 : r.dueAt <= now ? 0 : 2;
  };
  return items.map((item, index) => ({ item, index })).sort((a, b) => priority(a.item) - priority(b.item)
    || (progress[a.item.id]?.dueAt || 0) - (progress[b.item.id]?.dueAt || 0) || a.index - b.index)
    .slice(0, limit).map(({ item }) => item);
}

/** @param {StudyState} state @param {{ german: string, english: string, note?: string, source: string, mode: string }} value @param {string} id */
export function addStudyCard(state, value, id) {
  if (!["natural", "funny"].includes(value.mode) || !value.german?.trim() || !value.english?.trim()) return { state, status: "ineligible" };
  if (state.cards.some(c => c.german.normalize("NFC").trim() === value.german.normalize("NFC").trim())) return { state, status: "duplicate" };
  if (state.cards.length >= MAX_CARDS) return { state, status: "full" };
  const card = { id, german: value.german.slice(0, 5000), english: value.english.slice(0, 5000), note: (value.note || "").slice(0, 5000), source: value.source.slice(0, 2500), review: emptyReview() };
  return { state: { ...state, cards: [card, ...state.cards] }, status: "saved" };
}
