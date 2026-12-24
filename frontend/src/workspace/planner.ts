type Track = {
  match: RegExp
  question: string
  choices: [string, string, string]
  correct: number
  why: string
  repair: string
  practice: string
  stretch: string
  proof: string
}

const tracks: Track[] = [
  {
    match: /\bpython\b/i,
    question: "Python check · A function prints 8 and has no return statement. What value does the caller receive?",
    choices: ["8", "None", "An error"], correct: 1,
    why: "print displays 8. Without an explicit return, Python gives the caller None.",
    repair: "Write two double(n) functions, one printing and one returning. Compare their results with type().",
    practice: "Write progress(done, total) to return a percentage. Verify that progress(3, 4) returns 75.",
    stretch: "Build progress(done, total) to return a percentage. Define and test what happens with zero tasks and invalid counts.",
    proof: "Use the returned value to choose a revision task. Explain why printing alone would fail."
  },
  {
    match: /\b(sql|postgres(?:ql)?|mysql)\b/i,
    question: "SQL check · A score column contains 8, NULL and 0. What does COUNT(score) return?",
    choices: ["1", "2", "3"], correct: 1,
    why: "COUNT(score) skips NULL but includes zero. COUNT(*) counts all three rows.",
    repair: "Create three score rows with 8, NULL and 0. Compare COUNT(*) with COUNT(score).",
    practice: "Group scores by learner and show both submitted and missing scores.",
    stretch: "Count submissions per learner with a LEFT JOIN. Include a learner with no submissions. Check the count for that learner.",
    proof: "Explain how treating a missing submission as zero would change an average."
  },
  {
    match: /\b(algebra|linear equations?)\b/i,
    question: "Algebra check · If 3(x − 2) = 12, what is x?",
    choices: ["2", "4", "6"], correct: 2,
    why: "Divide both sides by 3 to get x − 2 = 4, then add 2.",
    repair: "Solve x − 2 = 4 using the same operation on each side. Substitute your result.",
    practice: "Solve 5(x + 3) = 40 two ways, first dividing and then expanding.",
    stretch: "Find the mistake in 2(x + 4) = 2x + 4. Use x = 1 to prove it.",
    proof: "Create a bracket equation with solution −3 and verify it by substitution."
  },
  {
    match: /\b(javascript|typescript|js|ts|react)\b/i,
    question: "JavaScript check · const a = [1]; const b = a; b.push(2). What is a.length?",
    choices: ["2", "1", "An error"], correct: 0,
    why: "Both names reference the same array. const prevents reassignment but allows mutation.",
    repair: "Compare b = a with b = [...a]. Push a task into b and inspect both arrays.",
    practice: "Write addTask(tasks, title) so it returns a new array and leaves the original unchanged.",
    stretch: "Write toggleTask(tasks, id) using map. Keep unchanged objects identical by reference.",
    proof: "Test your task updater with a frozen input and explain why a shallow copy can still share nested data."
  }
]

export function plan(goal: string, answer?: number) {
  const track = tracks.find(t => t.match.test(goal))
  const minutes = Number(goal.match(/\b(\d{1,3})\s*(?:min(?:ute)?s?|m)\b/i)?.[1])
  const brief = minutes > 0 && minutes <= 15
  const options = track && answer === undefined ? track.choices : []
  const correct = track && answer === track.correct
  const reason = track
    ? answer === undefined ? track.question
      : (correct ? "Correct. " : "Let’s revisit that. ") + track.why
    : brief ? "Start with one short recall exercise." : "Here’s a practice cycle you can check against your own notes."
  const actions = track
    ? correct ? [track.stretch, track.proof] : [track.repair, track.practice, track.proof]
    : [/\b(exam|test|quiz|revise|revision)\b/i.test(goal)
        ? "Attempt one past question without notes. Mark where you first get stuck."
        : "Write one question you want to answer and predict the answer from memory.",
       "Compare your attempt with a worked example. Record the first difference.",
       "Try a new example without notes and explain what you changed."]
  const steps = options.length ? [] : actions.slice(0, brief ? 1 : undefined)
    .map(action => track ? action : action + " — " + goal.slice(0, 86))
  return {reason, options, steps}
}

export function studyRequest(prompt:string, tasks:readonly {id:string;title:string;done:boolean}[]){
  const command=prompt.trim().toLowerCase().replace(/[?!.]+$/, "")
  const pending=tasks.filter(task=>!task.done)
  const next=pending[0]
  const progress=tasks.length-pending.length
  if (/^(my |show (my )?)?(progress|status|tasks|roadmap)$/.test(command)){
    return {reason:tasks.length ? progress+" of "+tasks.length+" complete. "+(next?"Up next in your queue:":"All steps complete."):"No saved tasks yet. Tell me what you want to learn.",steps:pending.slice(0,3).map(t=>t.title)}
  }
  if (/^(next( task| step)?|what('s| is) next|what should i (study|do)( next)?|continue|resume|done|finished|mark (it |task )?(done|complete))$/.test(command)){
    return next?{reason:"Your next unfinished step. Mark it complete after you try it.",steps:[next.title],taskId:next.id}
       :{reason:tasks.length?"All steps complete. Choose a new topic to practise.":"Start by telling me a subject and how much time you have.",steps:[]}
  }
  return undefined
}
