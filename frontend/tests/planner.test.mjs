import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../src/workspace/planner.ts";

for (const [goal, index] of Object.entries({
  Python: 1,
  SQL: 1,
  JavaScript: 0,
  Algebra: 2,
})) {
  test(goal + " branches on the answer", () => {
    const check = plan(goal);
    assert.equal(check.options.length, 3);
    assert.deepEqual(check.steps, []);
    const pass = plan(goal, index);
    const retry = plan(goal, (index + 1) % 3);
    assert.match(pass.reason, /^Correct/);
    assert.notEqual(pass.steps[0], retry.steps[0]);
    assert.equal(pass.steps.at(-1), retry.steps.at(-1));
    assert.equal(plan(goal + " in 15 minutes", index).steps.length, 1);
  });
}
test("general goals fit cloud limits and distinguish revision", () => {
  for (const goal of ["biology exam", "x".repeat(120)]) {
    const { steps } = plan(goal);
    assert.equal(steps.length, 3);
    assert.ok(steps.every((s) => s.length <= 180));
  }
  assert.match(plan("biology exam").steps[0], /past question/);
});
test("follow-ups use actual progress and never invent tasks", async () => {
  const { studyRequest } = await import("../src/workspace/planner.ts");
  const tasks = [
    { id: "a", title: "read", done: true },
    { id: "b", title: "solve", done: false },
  ];
  assert.equal(studyRequest("What's next?", tasks).taskId, "b");
  assert.deepEqual(studyRequest("progress", tasks).steps, ["solve"]);
  assert.deepEqual(studyRequest("done", []).steps, []);
  assert.equal(studyRequest("next generation biology", tasks), undefined);
});
test("completed practice changes checks for that subject only", async () => {
  const { hasPriorPractice } = await import("../src/workspace/planner.ts");
  for (const [goal, first, next] of [
    ["Python", 1, 1],
    ["SQL", 1, 0],
    ["Algebra", 2, 2],
    ["React", 0, 1],
  ]) {
    const task = { title: plan(goal, first).steps[0], done: false };
    assert.equal(hasPriorPractice(goal, [task]), false);
    task.done = true;
    assert.equal(hasPriorPractice(goal, [task]), true);
    assert.equal(
      hasPriorPractice(goal === "Python" ? "SQL" : "Python", [task]),
      false,
    );
    assert.notEqual(plan(goal).reason, plan(goal, undefined, true).reason);
    assert.match(plan(goal, next, true).reason, /^Correct/);
    assert.ok(plan(goal, next, true).steps.every((step) => step.length <= 180));
  }
});
test("review prioritizes errors and replaces stale attempts across chats", async () => {
  const { reviewQueue } = await import("../src/workspace/planner.ts");
  const old = { prompt: "Python", answer: 0, answeredAt: 1000 };
  const recent = { prompt: "Python", answer: 1, answeredAt: 3000 };
  const sql = { prompt: "SQL", answer: 0, answeredAt: 2000 };
  const chats = [{ turns: [recent, sql] }, { turns: [old] }];
  assert.equal(reviewQueue(chats, 601999).due.length, 0);
  const result = reviewQueue(chats, 602000);
  assert.deepEqual(
    result.due.map((t) => t.prompt),
    ["SQL"],
  );
  assert.equal(result.ordered.length, 2);
  assert.equal(result.ordered[1].followUp, true);
  assert.equal(reviewQueue([], Infinity).ordered.length, 0);
});
