type Track = {
  match: RegExp;
  question: string;
  choices: [string, string, string];
  correct: number;
  why: string;
  repair: string;
  practice: string;
  stretch: string;
  proof: string;
};

const tracks: Track[] = [
  {
    match: /\bpython\b/i,
    question:
      "Python check · A function prints 8 and has no return statement. What value does the caller receive?",
    choices: ["8", "None", "An error"],
    correct: 1,
    why: "print displays 8. Without an explicit return, Python gives the caller None.",
    repair:
      "Write two double(n) functions, one printing and one returning. Compare their results with type().",
    practice:
      "Write progress(done, total) to return a percentage. Verify that progress(3, 4) returns 75.",
    stretch:
      "Build progress(done, total) to return a percentage. Define and test what happens with zero tasks and invalid counts.",
    proof:
      "Use the returned value to choose a revision task. Explain why printing alone would fail.",
  },
  {
    match: /\b(sql|postgres(?:ql)?|mysql)\b/i,
    question:
      "SQL check · A score column contains 8, NULL and 0. What does COUNT(score) return?",
    choices: ["1", "2", "3"],
    correct: 1,
    why: "COUNT(score) skips NULL but includes zero. COUNT(*) counts all three rows.",
    repair:
      "Create three score rows with 8, NULL and 0. Compare COUNT(*) with COUNT(score).",
    practice:
      "Group scores by learner and show both submitted and missing scores.",
    stretch:
      "Count submissions per learner with a LEFT JOIN. Include a learner with no submissions. Check the count for that learner.",
    proof:
      "Explain how treating a missing submission as zero would change an average.",
  },
  {
    match: /\b(algebra|linear equations?)\b/i,
    question: "Algebra check · If 3(x − 2) = 12, what is x?",
    choices: ["2", "4", "6"],
    correct: 2,
    why: "Divide both sides by 3 to get x − 2 = 4, then add 2.",
    repair:
      "Solve x − 2 = 4 using the same operation on each side. Substitute your result.",
    practice:
      "Solve 5(x + 3) = 40 two ways, first dividing and then expanding.",
    stretch: "Find the mistake in 2(x + 4) = 2x + 4. Use x = 1 to prove it.",
    proof:
      "Create a bracket equation with solution −3 and verify it by substitution.",
  },
  {
    match: /\b(javascript|typescript|js|ts|react)\b/i,
    question:
      "JavaScript check · const a = [1]; const b = a; b.push(2). What is a.length?",
    choices: ["2", "1", "An error"],
    correct: 0,
    why: "Both names reference the same array. const prevents reassignment but allows mutation.",
    repair:
      "Compare b = a with b = [...a]. Push a task into b and inspect both arrays.",
    practice:
      "Write addTask(tasks, title) so it returns a new array and leaves the original unchanged.",
    stretch:
      "Write toggleTask(tasks, id) using map. Keep unchanged objects identical by reference.",
    proof:
      "Test your task updater with a frozen input and explain why a shallow copy can still share nested data.",
  },
];

const followUps: Track[] = [
  {
    match: /\bpython\b/i,
    question:
      "Python follow-up · A progress function returns 0 for an empty queue. What does progress(0, 0) or 100 evaluate to?",
    choices: ["0", "100", "None"],
    correct: 1,
    why: "Zero is falsy in Python, so or selects 100. Check for None explicitly when zero is meaningful.",
    repair:
      "Compare 0 or 100 and None or 100 in Python. Which case should display a fallback?",
    practice:
      "Write a display helper that keeps a real score of zero but renders None as ungraded.",
    stretch:
      "Test your display helper with 0, None and 100. Preserve real scores and flag missing ones.",
    proof:
      "Show how using or 100 would distort a class average that includes a zero.",
  },
  {
    match: /\b(sql|postgres(?:ql)?|mysql)\b/i,
    question:
      "SQL follow-up · A LEFT JOIN has one learner with no matching scores. What does COUNT(scores.id) return for that learner?",
    choices: ["0", "1", "NULL"],
    correct: 0,
    why: "The unmatched row has a NULL score ID. COUNT(scores.id) skips that value.",
    repair:
      "Sketch a LEFT JOIN for one learner with no scores and mark the NULL fields.",
    practice:
      "Count score IDs per learner, including learners without any scores.",
    stretch:
      "Write a query that returns only learners with no submissions using HAVING.",
    proof:
      "Compare the row counts after moving a score filter from ON to WHERE.",
  },
  {
    match: /\b(algebra|linear equations?)\b/i,
    question:
      "Algebra follow-up · How many solutions does 2(x + 3) = 2x + 6 have?",
    choices: ["None", "One", "Infinitely many"],
    correct: 2,
    why: "Expanding the left side gives the right side for every real x.",
    repair: "Substitute 0 and 5 into each side of 2(x + 3) = 2x + 6.",
    practice: "Expand 4(x + 2) = 4x + 8 and explain why x cancels.",
    stretch:
      "Change just one constant in the identity to make an equation with no solution.",
    proof:
      "Construct one equation each with zero, one and infinitely many solutions.",
  },
  {
    match: /\b(javascript|typescript|js|ts|react)\b/i,
    question:
      "JavaScript follow-up · const a = [{n:1}]; const b = [...a]; b[0].n = 3. What is a[0].n?",
    choices: ["1", "3", "undefined"],
    correct: 1,
    why: "Spread copies the array. The nested object is still shared.",
    repair:
      "Compare a === b and a[0] === b[0] after copying an array with spread.",
    practice:
      "Copy the first task object before changing its title, then inspect the original.",
    stretch:
      "Write an immutable nested task update that preserves references to unaffected tasks.",
    proof:
      "Add a regression test that checks both object identity and the original values.",
  },
];

// Keep the first four indices stable for conversations saved before topic routing.
const names = [
  "Python",
  "SQL",
  "Algebra",
  "JavaScript",
  "SQL LEFT JOIN",
  "Python loops",
  "Photosynthesis",
  "Average speed",
];
const joins = /\bleft\s+(?:outer\s+)?joins?\b|\bsql\s+joins?\b/i;
const loops =
  /\bpython\b.*\b(?:loops?|range|iteration)\b|\b(?:loops?|range|iteration)\b.*\bpython\b/is;
const plants = /\bphotosynthesis\b/i;
const speed = /\b(?:average speed|speed and distance|speed distance time)\b/i;
tracks.push(
  {
    match: joins,
    question:
      "SQL LEFT JOIN · Asha has two scores. Ben has none. How many rows does students LEFT JOIN scores ON students.id = scores.student_id produce for these two students?",
    choices: ["1", "2", "3"],
    correct: 2,
    why: "Asha contributes two rows, one per match. Ben still contributes one row, with NULL in the score columns. That makes three rows.",
    repair:
      "Draw the three rows for Asha and Ben. Put NULL in Ben’s empty score column.",
    practice:
      "Write a LEFT JOIN from students to scores. Predict the rows if Ben gets his first score.",
    stretch:
      "List each student and their number of scores, including students with zero. Use LEFT JOIN and COUNT(scores.id).",
    proof: "Explain why COUNT(*) gives Ben one row even when he has no scores.",
  },
  {
    match: loops,
    question:
      "Python loops · What is the last value of i in for i in range(2, 8, 2)?",
    choices: ["6", "8", "4"],
    correct: 0,
    why: "Start at 2 and add 2 each time. The stop value is excluded, so the loop visits 2, 4 and 6.",
    repair:
      "List the values in range(2, 8, 2) on paper, then check with list(range(2, 8, 2)).",
    practice:
      "Use range to print 3, 6 and 9. Check that the loop stops before 12.",
    stretch:
      "Write a countdown using range that prints 10, 8, 6, 4, 2 and stops before zero.",
    proof: "Explain which argument controls the direction of a Python range.",
  },
  {
    match: plants,
    question:
      "Photosynthesis · Which substance supplies the carbon in the sugars a plant makes?",
    choices: ["Water", "Carbon dioxide", "Oxygen"],
    correct: 1,
    why: "Leaves take in carbon dioxide. The plant uses energy from light to build sugars from that carbon. Water supplies hydrogen.",
    repair:
      "Sketch a leaf and label the incoming water, light and carbon dioxide. Circle the source of carbon.",
    practice: "Trace one carbon atom from the air into a sugar molecule.",
    stretch:
      "Predict how reducing carbon dioxide affects sugar production when water and light are plentiful.",
    proof:
      "Explain the difference between an energy source and a source of matter in photosynthesis.",
  },
  {
    match: speed,
    question:
      "Average speed · A bus covers 90 km in 1.5 hours, including stops. What is its average speed?",
    choices: ["45 km/h", "60 km/h", "135 km/h"],
    correct: 1,
    why: "Divide the total distance by the full elapsed time, including stops. 90 ÷ 1.5 = 60 km/h.",
    repair:
      "Convert 90 minutes into hours. Divide 90 km by that time and label the units.",
    practice: "Find the average speed for 120 km in 2 hours and 30 minutes.",
    stretch:
      "A bus travels 30 km in 30 minutes and 60 km in 90 minutes. Calculate its average speed over both legs.",
    proof:
      "Explain why a longer rest lowers average speed even if the driving speed stays the same.",
  },
);
followUps.push(
  {
    match: joins,
    question:
      "SQL LEFT JOIN · Keep every student but match only passing scores. Where should scores.mark >= 50 go?",
    choices: ["In WHERE", "In the JOIN’s ON condition", "In ORDER BY"],
    correct: 1,
    why: "ON decides which scores match. WHERE filters the result after the join, so a condition like NULL >= 50 removes unmatched students.",
    repair:
      "Compare ON s.id = r.student_id AND r.mark >= 50 with filtering r.mark in WHERE. Trace a student with no scores.",
    practice:
      "Write a LEFT JOIN that includes every student and only scores of at least 50.",
    stretch:
      "Count passing scores per student with LEFT JOIN. Verify a student with only failing scores gets zero.",
    proof:
      "Explain what happens to unmatched rows when a right-side filter moves to WHERE.",
  },
  {
    match: loops,
    question: "Python loops · What is list(range(5, 0, -2))?",
    choices: ["[5, 3, 1, -1]", "[]", "[5, 3, 1]"],
    correct: 2,
    why: "A negative step moves downward. The next value after 1 would be −1, past the stop boundary.",
    repair:
      "Trace range(5, 0, -2) one subtraction at a time. Stop before reaching or passing zero.",
    practice: "Count down from 7 to 1 using only odd numbers.",
    stretch:
      "Write a loop that sums the odd numbers from 9 down to 1. Verify the sum is 25.",
    proof: "Explain why range(5, 0) is empty without a negative step.",
  },
  {
    match: plants,
    question:
      "Photosynthesis · Which molecule is split to release oxygen during the light reactions?",
    choices: ["Water", "Carbon dioxide", "Glucose"],
    correct: 0,
    why: "The light reactions split water, releasing oxygen. Carbon dioxide supplies carbon for sugars.",
    repair:
      "Draw separate arrows from water to oxygen and from carbon dioxide to sugar.",
    practice:
      "Label where light energy is used and where oxygen is released in a chloroplast sketch.",
    stretch:
      "Predict where labelled oxygen atoms from water could be detected during photosynthesis.",
    proof: "Explain why the oxygen released by a leaf comes from water.",
  },
  {
    match: speed,
    question:
      "Average speed · Walk 3 km in one hour, rest for one hour, then walk 3 km in another hour. What is the average over the whole trip?",
    choices: ["2 km/h", "3 km/h", "6 km/h"],
    correct: 0,
    why: "The whole trip takes three hours. Divide 6 km by 3 hours to get 2 km/h.",
    repair:
      "Draw a timeline including the rest and mark the distance covered each hour.",
    practice: "Recalculate the walking trip with a 30-minute rest.",
    stretch:
      "Find the longest rest that lets you average 2.4 km/h over this 6 km walk with two hours of walking.",
    proof: "Compare moving time and elapsed time for a walk with one stop.",
  },
);

const examples = [
  [
    "A function can display a number without giving it back to the caller. If double(n) contains return n * 2, then result = double(3) stores 6.",
    "Python’s or returns the first truthy value, or the last value if none is truthy. For example, an empty string or 'guest' gives 'guest'.",
  ],
  [
    "COUNT(*) counts rows. COUNT(column) counts rows with a value in that column. For [5, NULL], the two counts are 2 and 1.",
    "A LEFT JOIN keeps every left row. For a student with no scores, the extra columns are NULL. COUNT(column) ignores NULL.",
  ],
  [
    "Undo operations in reverse order. For 2(x + 1) = 10, first divide by 2, then subtract 1. Substituting x = 4 gives 10.",
    "Simplify both sides. If x + 1 = x + 1, every x works. If x + 1 = x + 2, no x works.",
  ],
  [
    "An assignment can give two names to one array. With const a = []; const b = a; changing b also changes what you see through a.",
    "The spread operator creates a new outer array. If the array contains objects, the copies still point to those same objects.",
  ],
  [
    "A LEFT JOIN keeps every row on the left. Each match adds a result row. If there is no match, the right columns are NULL.\n\nSELECT s.name, r.mark\nFROM students s\nLEFT JOIN scores r ON s.id = r.student_id;\n\nIf Mira scored 70 and Ravi has no score, the rows are (Mira, 70) and (Ravi, NULL).",
    "ON controls which records match. WHERE filters the rows left after the join. For example, ON s.id = r.student_id AND r.term = 1 keeps even students without term 1 scores.",
  ],
  [
    "range(start, stop, step) starts at the first number and stops before the second. For example, list(range(1, 6, 2)) gives [1, 3, 5].",
    "A negative step counts down. For example, list(range(6, 1, -2)) gives [6, 4, 2].",
  ],
  [
    "Plants use light energy to turn water and carbon dioxide into sugars. For example, carbon from the air can end up in the fruit of a tomato plant.",
    "Light energy drives the splitting of water. The plant releases oxygen and uses the electrons to help make sugars.",
  ],
  [
    "Average speed is total distance divided by total time. For example, cycling 12 km in 30 minutes gives 12 ÷ 0.5 = 24 km/h.",
    "Count resting time when finding the average for a whole trip. Travelling 10 km in an hour and resting an hour gives 10 ÷ 2 = 5 km/h.",
  ],
];

function trackIndex(goal: string, legacy = false) {
  if (!legacy) {
    const specific = tracks.findIndex((t, i) => i >= 4 && t.match.test(goal));
    if (specific >= 0) return specific;
  }
  return tracks.findIndex((t, i) => i < 4 && t.match.test(goal));
}

export function lesson(goal: string, followUp = false, legacy = false) {
  const index = trackIndex(goal, legacy);
  return {
    name: names[index],
    example: examples[index]?.[followUp ? 1 : 0],
    correct: (followUp ? followUps : tracks)[index]?.correct,
  };
}

export function practiceForTask(title: string) {
  const index = [...tracks, ...followUps].findIndex((t) =>
    [t.repair, t.practice, t.stretch, t.proof].includes(title),
  );
  return index < 0 ? undefined : names[index % tracks.length];
}

export function hasPriorPractice(
  goal: string,
  tasks: readonly { title: string; done: boolean }[],
) {
  const track = tracks[trackIndex(goal)];
  return (
    !!track &&
    tasks.some(
      (t) =>
        t.done &&
        [track.practice, track.stretch, track.proof].includes(t.title),
    )
  );
}

export function plan(
  goal: string,
  answer?: number,
  followUp = false,
  legacy = false,
) {
  const track = (followUp ? followUps : tracks)[trackIndex(goal, legacy)];
  const minutes = Number(
    goal.match(/\b(\d{1,3})\s*(?:min(?:ute)?s?|m)\b/i)?.[1],
  );
  const brief =
    minutes > 0 ? minutes <= 15 : /\b(quick|short|fast review)\b/i.test(goal);
  const options = track && answer === undefined ? track.choices : [];
  const correct = track && answer === track.correct;
  const reason = track
    ? answer === undefined
      ? track.question
      : (correct ? "Correct. " : "Let’s revisit that. ") + track.why
    : brief
      ? "I don’t have a guided lesson for this topic yet. Use your notes for this quick recall exercise."
      : "I don’t have a guided lesson for this topic yet. Try this study plan with your own material.";
  const actions = track
    ? correct
      ? [track.stretch, track.proof]
      : [track.repair, track.practice, track.proof]
    : [
        /\b(exam|test|quiz|revise|revision)\b/i.test(goal)
          ? "Attempt one past question without notes. Mark where you first get stuck."
          : "Write one question you want to answer and predict the answer from memory.",
        "Compare your attempt with a worked example. Record the first difference.",
        "Try a new example without notes and explain what you changed.",
      ];
  const steps = options.length
    ? []
    : actions
        .slice(0, brief ? 1 : undefined)
        .map((action) =>
          track ? action : (action + " — " + goal).slice(0, 180),
        );
  return { reason, options, steps };
}

export function studyRequest(
  prompt: string,
  tasks: readonly { id: string; title: string; done: boolean }[],
) {
  const command = prompt
    .trim()
    .toLowerCase()
    .replace(/[?!.]+$/, "");
  const pending = tasks.filter((task) => !task.done);
  const next = pending[0];
  const progress = tasks.length - pending.length;
  if (/^(my |show (my )?)?(progress|status|tasks|roadmap)$/.test(command)) {
    return {
      reason: tasks.length
        ? progress +
          " of " +
          tasks.length +
          " complete. " +
          (next ? "Up next in your queue:" : "All steps complete.")
        : "No saved tasks yet. Tell me what you want to learn.",
      steps: pending.slice(0, 3).map((t) => t.title),
    };
  }
  if (
    /^(next( task| step)?|what('s| is) next|what should i (study|do)( next)?|continue|resume|done|finished|mark (it |task )?(done|complete))$/.test(
      command,
    )
  ) {
    return next
      ? {
          reason:
            "Your next unfinished step. Mark it complete after you try it.",
          steps: [next.title],
          taskId: next.id,
        }
      : {
          reason: tasks.length
            ? "All steps complete. Choose a new topic to practise."
            : "Start by telling me a subject and how much time you have.",
          steps: [],
        };
  }
  return undefined;
}

type Attempt = {
  prompt: string;
  lessonVersion?: number;
  answer?: number;
  answeredAt?: number;
  followUp?: boolean;
};
export function reviewQueue(
  chats: readonly { turns: Attempt[] }[],
  now = Date.now(),
) {
  const latest = new Map<
    number,
    {
      prompt: string;
      time: number;
      due: number;
      correct: boolean;
      followUp: boolean;
    }
  >();
  const turns = chats
    .flatMap((c) => c.turns)
    .filter((t) => t.answeredAt && t.answer !== undefined)
    .sort((a, b) => a.answeredAt! - b.answeredAt!);
  for (const turn of turns) {
    const index = trackIndex(turn.prompt, turn.lessonVersion === 1);
    const track = (turn.followUp ? followUps : tracks)[index];
    const prompt = names[index];
    if (!track || !prompt || !turn.answeredAt) continue;
    const correct = turn.answer === track.correct;
    const delay = correct
      ? (latest.get(index)?.correct ? 7 : 2) * 86400000
      : 600000;
    latest.set(index, {
      prompt,
      time: turn.answeredAt,
      due: turn.answeredAt + delay,
      correct,
      followUp: correct ? !turn.followUp : !!turn.followUp,
    });
  }
  const ordered = [...latest.values()].sort((a, b) => a.due - b.due);
  return { ordered, due: ordered.filter((x) => x.due <= now) };
}
