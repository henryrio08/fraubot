import test from "node:test";
import assert from "node:assert/strict";
import content from "../data/study.json" with { type: "json" };
import { addStudyCard, emptyStudy, MAX_CARDS, restoreStudy, reviewAnswer, reviewQueue } from "../lib/study.mjs";

test("review intervals grow after recall and a mistake returns soon without erasing history", () => {
  let review;
  let previousInterval = 0;
  const now = 1_000_000;
  for (let i = 1; i <= 5; i++) {
    review = reviewAnswer(review, true, now);
    assert.equal(review.attempts, i);
    assert.equal(review.correct, i);
    assert.ok(review.dueAt - now > previousInterval);
    previousInterval = review.dueAt - now;
  }
  const missed = reviewAnswer(review, false, now);
  assert.equal(missed.dueAt, now + 60_000);
  assert.equal(missed.streak, 0);
  assert.equal(missed.attempts, 6);
  assert.equal(missed.correct, 5);
  assert.equal(reviewAnswer(missed, true, now).dueAt, now + 600_000);
});

test("due reviews precede new questions and future reviews without mutating content", () => {
  const items = [{ id: "new" }, { id: "future" }, { id: "late" }, { id: "due" }];
  const progress = { future: reviewAnswer(undefined, true, 1000), late: reviewAnswer(undefined, false, 0), due: reviewAnswer(undefined, false, 1000) };
  assert.deepEqual(reviewQueue(items, progress, 62_000).map(x => x.id), ["late", "due", "new", "future"]);
  assert.equal(reviewQueue(items, progress, 62_000, 2).length, 2);
  assert.deepEqual(items.map(x => x.id), ["new", "future", "late", "due"]);
});

test("saved replies deduplicate, preserve German, and exclude gibberish and academic parody", () => {
  const value = { german: "Ich brauche einen Moment.", english: "I need a moment.", source: "Antworte bitte.", note: "Brauchen takes an accusative object.", mode: "natural" };
  const saved = addStudyCard(emptyStudy(), value, "one");
  assert.equal(saved.status, "saved");
  assert.equal(addStudyCard(saved.state, value, "two").status, "duplicate");
  for (const mode of ["gibberish", "fluent"]) assert.equal(addStudyCard(emptyStudy(), { ...value, mode }, "bad").status, "ineligible");
  assert.equal(addStudyCard(emptyStudy(), { ...value, english: "" }, "bad").status, "ineligible");
  assert.deepEqual(restoreStudy(JSON.parse(JSON.stringify(saved.state))), saved.state);
  const full = { ...emptyStudy(), cards: Array.from({ length: MAX_CARDS }, (_, i) => ({ ...saved.state.cards[0], id: String(i), german: String(i) })) };
  assert.equal(addStudyCard(full, value, "overflow").status, "full");
});

test("malformed and obsolete browser data recover without allowing unbounded cards or invalid counters", () => {
  for (const value of [null, [], "bad", { version: 2 }]) assert.deepEqual(restoreStudy(value), emptyStudy());
  const valid = addStudyCard(emptyStudy(), { german: "Grüße!", english: "Greetings!", source: "Hallo", mode: "funny" }, "one").state.cards[0];
  const state = restoreStudy({ version: 1, progress: { "cases-1": reviewAnswer(undefined, true, 0), bad: { ...reviewAnswer(undefined, true, 0), correct: 50 } },
    cards: [valid, valid, { ...valid, id: "negative", review: { ...valid.review, dueAt: -1 } }, { ...valid, id: "large", german: "x".repeat(5001) }] });
  assert.deepEqual(Object.keys(state.progress), ["cases-1"]);
  assert.equal(state.cards.length, 1);
  assert.equal(state.cards[0].german, "Grüße!");
});

test("the original practice bank covers each topic with answerable, explained questions", () => {
  assert.equal(content.drills.length, 30);
  assert.equal(new Set(content.drills.map(q => q.id)).size, content.drills.length);
  for (const topic of content.topics) assert.equal(content.drills.filter(q => q.topic === topic.id).length, 5);
  for (const q of content.drills) {
    assert.equal(new Set(q.options).size, 3);
    assert.ok(q.options.includes(q.answer));
    assert.ok(q.explanation.length > 35 && q.translation && q.completed);
    if (q.german.includes("___")) assert.equal(q.german.replace("___", q.answer), q.completed);
  }
});
