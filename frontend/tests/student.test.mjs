import test from "node:test";
import assert from "node:assert/strict";
import {
  plan,
  lesson,
  reviewQueue,
  practiceForTask,
} from "../src/workspace/planner.ts";

test("a specific exam question gets the right lesson and fits the time budget", () => {
  const text =
    "My database exam is tomorrow. I have 15 minutes. Can you explain SQL LEFT JOIN with an example and quiz me?";
  assert.match(lesson(text).example, /LEFT JOIN scores/);
  assert.match(plan(text).reason, /Asha/);
  assert.deepEqual(plan(text).options, ["1", "2", "3"]);
  assert.equal(plan(text, 1).steps.length, 1);
  assert.match(plan(text, 1).reason, /Ben/);
  assert.match(plan(text, 2).reason, /^Correct/);
  assert.match(plan(text, 1, true).reason, /^Correct/);
});
test("old answers keep their original SQL question and review schedule", () => {
  const prompt = "SQL LEFT JOIN";
  assert.match(plan(prompt, undefined, false, true).reason, /COUNT/);
  const turns = [
    { prompt, answer: 1, answeredAt: 1000, lessonVersion: 1 },
    { prompt, answer: 1, answeredAt: 2000, lessonVersion: 2 },
  ];
  const queue = reviewQueue([{ turns }], 602000);
  assert.equal(queue.ordered.length, 2);
  assert.deepEqual(
    queue.due.map((x) => x.prompt),
    ["SQL LEFT JOIN"],
  );
  assert.equal(queue.ordered[1].prompt, "SQL");
});
for (const [prompt, answers] of Object.entries({
  "SQL LEFT JOIN": [2, 1],
  "Python loops": [0, 2],
  Photosynthesis: [1, 0],
  "Average speed": [1, 0],
  Python: [1, 1],
  SQL: [1, 0],
  JavaScript: [0, 1],
  Algebra: [2, 2],
})) {
  test(prompt + " has two working checks with practice and a review", () => {
    for (const [i, correct] of answers.entries()) {
      const followUp = Boolean(i);
      assert.ok(lesson(prompt, followUp).example);
      assert.equal(plan(prompt, undefined, followUp).options.length, 3);
      for (let answer = 0; answer < 3; answer++) {
        const result = plan(prompt, answer, followUp);
        assert.equal(result.reason.startsWith("Correct"), answer === correct);
        for (const step of result.steps) {
          assert.ok(step.length <= 180);
          assert.equal(practiceForTask(step), prompt);
        }
        const queue = reviewQueue(
          [{ turns: [{ prompt, followUp, answeredAt: 1000, answer }] }],
          601000,
        );
        assert.equal(queue.due.length, answer === correct ? 0 : 1);
        assert.equal(
          queue.ordered[0].followUp,
          answer === correct ? !followUp : followUp,
        );
      }
    }
  });
}
test("unsupported subjects have an explicit self-study fallback", () => {
  const result = plan("French vocabulary in 10 min");
  assert.match(result.reason, /your notes/);
  assert.equal(result.options.length, 0);
  assert.equal(result.steps.length, 1);
  assert.equal(practiceForTask("My custom task"), undefined);
});
