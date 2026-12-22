import test from "node:test";
import assert from "node:assert/strict";
import { SpeakerTurns, followsSpeaker } from "../lib/speaker-follow.mjs";

const start = (id, ms) => ({ type: "speechStart", turnId: id, audioProcessedMs: ms });
const text = ms => ({ type: "transcript", transcript: "partial", audioProcessedMs: ms });
const label = (who, ms) => ({ type: "speaker", label: who, audioProcessedMs: ms });
const done = (id, ms, transcript) => ({ type: "speechComplete", turnId: id, audioProcessedMs: ms, transcript });

test("timestamped labels attribute completed turns to the matching speaker", () => {
  const stream = new SpeakerTurns();
  stream.accept(start(1, 0)); stream.accept(text(800)); stream.accept(label("A", 800));
  assert.deepEqual(stream.accept(done(1, 1000, "Guten Morgen.")), [{ turnId: 1, text: "Guten Morgen.", speaker: "A", mixed: false }]);
  stream.accept(start(2, 1200)); stream.accept(text(1600)); stream.accept(label("B", 1600));
  assert.equal(stream.accept(done(2, 1800, "Hallo."))[0].speaker, "B");
});

test("a delayed A label after B starts updates A, without assigning it to B", () => {
  const stream = new SpeakerTurns();
  stream.accept(start(1, 0)); stream.accept(text(700));
  assert.equal(stream.accept(done(1, 800, "Frage A"))[0].speaker, undefined);
  stream.accept(start(2, 900));
  assert.equal(stream.accept(label("A", 700))[0].speaker, "A");
  stream.accept(text(1200));
  assert.equal(stream.accept(done(2, 1300, "Frage B"))[0].speaker, undefined);
  assert.equal(stream.accept(label("B", 1200))[0].speaker, "B");
});

test("mixed turns are not reduced to the last speaker", () => {
  const stream = new SpeakerTurns();
  stream.accept(start(1, 0)); stream.accept(text(300)); stream.accept(label("A", 300));
  stream.accept(text(700)); stream.accept(label("B", 700));
  const result = stream.accept(done(1, 900, "A and B"))[0];
  assert.equal(result.speaker, undefined); assert.equal(result.mixed, true);
  assert.equal(followsSpeaker({ source: "live", session: "one", ...result }, "one", "B"), false);
});

test("a label covering only the start of a turn cannot authorize its final text", () => {
  const stream = new SpeakerTurns();
  stream.accept(start(1, 0)); stream.accept(label("A", 200)); stream.accept(text(700));
  assert.equal(stream.accept(done(1, 800, "Later words"))[0].speaker, undefined);
  assert.equal(stream.accept(label("A", 700))[0].speaker, "A");
  assert.deepEqual(stream.accept(label("A", 700)), []);
});

test("following blocks unknown voices, other voices and old-session labels; typed/demo input still works", () => {
  const turn = { source: "live", session: "new", speaker: "A" };
  assert.equal(followsSpeaker(turn, "new", "choose"), false);
  assert.equal(followsSpeaker(turn, "new", "A"), true);
  assert.equal(followsSpeaker(turn, "new", "B"), false);
  assert.equal(followsSpeaker(turn, "old", "A"), false);
  assert.equal(followsSpeaker({ ...turn, speaker: undefined }, "new", "A"), false);
  assert.equal(followsSpeaker({ ...turn, mixed: true }, "new", "A"), false);
  assert.equal(followsSpeaker(turn, "new", "all"), true);
  for (const source of ["typed", "demo"]) assert.equal(followsSpeaker({ source }, "new", "choose"), true);
});

test("missing timestamps and invalid labels cannot create a matched speaker", () => {
  const stream = new SpeakerTurns();
  stream.accept(start(1, 0)); stream.accept(text(700));
  stream.accept({ type: "speaker", label: "A" });
  stream.accept(label("<script>", 700));
  assert.equal(stream.accept(done(1, 800, "Words"))[0].speaker, undefined);
});

test("a new turn starting before the previous completion does not extend the old speaker span", () => {
  const stream = new SpeakerTurns();
  stream.accept(start(1, 0)); stream.accept(text(600)); stream.accept(label("A", 600));
  stream.accept({ type: "speechEnd", turnId: 1, audioProcessedMs: 700 });
  stream.accept(start(2, 800)); stream.accept(text(1000)); stream.accept(label("B", 1000));
  assert.equal(stream.accept(done(1, 1100, "Old turn"))[0].speaker, "A");
  assert.equal(stream.accept(done(2, 1200, "New turn"))[0].speaker, "B");
});
