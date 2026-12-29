import test from "node:test";
import assert from "node:assert/strict";
import {
  cardsFrom,
  normalize,
  findPassages,
  record,
  prioritize,
  schedule,
  validEntries,
} from "../src/workspace/course.ts";

test("a question mark stays with its answer in a custom quiz", () => {
  const [card] = cardsFrom("What is the capital of Japan? :: Tokyo");
  assert.equal(card.prompt, "What is the capital of Japan?");
  assert.equal(normalize(card.answer), normalize(" TOKYO. "));
});
test("only the closest note passages appear, keeping their PDF page", () => {
  const note =
    "[Page 1]\nThe capital of France is Paris.\n[Page 2]\nThe capital of Japan is Tokyo.";
  const hits = findPassages(note, "What is the capital of Japan?");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].page, 2);
  assert.deepEqual(findPassages(note, "algebra"), []);
  assert.equal(cardsFrom(note)[1].page, 2);
});
test("generated cloze cards are bounded and have recoverable answers", () => {
  const cards = cardsFrom(
    Array.from(
      { length: 300 },
      (_, i) => "An ecosystem contains several species in region " + i + ".",
    ).join("\n"),
  );
  assert.equal(cards.length, 120);
  for (const c of cards)
    assert.equal(c.prompt.replace("____", c.answer), c.source);
});
test("an overdue mistake comes before new questions and later correct answers", () => {
  const cards = cardsFrom("One :: 1\nTwo :: 2\nThree :: 3");
  const miss = record(undefined, false, 1000);
  const right = record(undefined, true, 1000);
  assert.equal(miss.due, 601000);
  assert.equal(right.due, 172801000);
  const results = { c1: miss, c2: right };
  assert.equal(prioritize(cards, results, 1001)[0].answer, "1");
  assert.equal(prioritize(cards, results, 601000)[0].answer, "2");
  const recovery = record(miss, true, 602000);
  assert.equal(recovery.streak, 1);
  assert.equal(recovery.missed, 1);
  assert.equal(record(recovery, true, 603000).due, 603000 + 7 * 86400000);
});
test("schedule is local-calendar based, removes duplicates and honors exam day", () => {
  const start = new Date(2026, 11, 30, 23);
  assert.deepEqual(schedule("1. A\n2. B\nA", "2027-01-03", start), [
    { title: "A", date: "2026-12-30" },
    { title: "B", date: "2027-01-01" },
  ]);
  assert.equal(schedule("A", "2026-12-30", start)[0].date, "2026-12-30");
  assert.deepEqual(schedule("A", "2026-12-29", start), []);
});
test("existing notes load and invalid quiz history fails validation", () => {
  const e = {
    id: "1",
    title: "Test",
    body: "Text",
    kind: "note",
    date: "",
    done: false,
  };
  assert.ok(validEntries([e]));
  assert.ok(validEntries([{ ...e, results: { c0: record(undefined, true) } }]));
  assert.equal(validEntries([{ ...e, results: { c0: { due: -1 } } }]), false);
});
