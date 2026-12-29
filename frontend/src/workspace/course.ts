export type Result = {
  attempts: number;
  streak: number;
  missed: number;
  due: number;
};
export type Entry = {
  id: string;
  kind: "subject" | "note" | "deadline" | "revision";
  title: string;
  body: string;
  date: string;
  done: boolean;
  results?: Record<string, Result>;
};
export type Card = {
  id: string;
  prompt: string;
  answer: string;
  source: string;
  page: number;
};
export const kinds = ["subject", "note", "deadline", "revision"] as const;
export function validEntries(input: unknown): input is Entry[] {
  return (
    Array.isArray(input) &&
    input.every(
      (e) =>
        e &&
        typeof e.id === "string" &&
        kinds.includes(e.kind) &&
        typeof e.title === "string" &&
        typeof e.body === "string" &&
        typeof e.date === "string" &&
        typeof e.done === "boolean" &&
        (!e.results ||
          (typeof e.results === "object" &&
            Object.values(e.results as Record<string, Result>).every(
              (r) =>
                r &&
                [r.attempts, r.streak, r.missed, r.due].every(
                  (n) => Number.isSafeInteger(n) && n >= 0,
                ),
            ))),
    )
  );
}
function parts(text: string) {
  let page = 1;
  return text
    .split(/\n+/)
    .flatMap((line) =>
      line.includes("::") ? [line] : line.split(/(?<=[.!?])\s+/),
    )
    .flatMap((line) => {
      const source = line.trim();
      const marker = /^\[Page (\d+)\]$/.exec(source);
      if (marker) {
        page = Number(marker[1]);
        return [];
      }
      return source.length > 2 ? [{ source, page }] : [];
    });
}
export function normalize(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.,;?!]+$/, "");
}
const words = (s: string) => normalize(s).match(/[\p{L}\p{N}]+/gu) ?? [];
const skip = new Set(
  "which explain these those their about where when what does with into that this from have than then only your been were more also such most called between while using could would should through within during there because each them other".split(
    " ",
  ),
);
export function findPassages(text: string, question: string) {
  const terms = [
    ...new Set(
      words(question).filter(
        (w) =>
          w.length > 2 &&
          !skip.has(w) &&
          ![
            "the",
            "for",
            "are",
            "how",
            "why",
            "can",
            "and",
            "you",
            "was",
          ].includes(w),
      ),
    ),
  ];
  return parts(text)
    .map((p) => {
      const found = new Set(words(p.source));
      return { ...p, score: terms.filter((t) => found.has(t)).length };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .filter((p, _, all) => p.score === all[0]?.score)
    .slice(0, 3);
}
export function cardsFrom(text: string): Card[] {
  const seen = new Set<string>();
  const cards: Card[] = [];
  for (const { source, page } of parts(text)) {
    if (source.length > 550) continue;
    const pair = /^(.{1,160}?)\s*::\s*(.{1,180})$/.exec(source);
    let prompt = pair?.[1]?.trim() || "",
      answer = pair?.[2]?.trim() || "";
    if (!pair) {
      if (words(source).length < 4) continue;
      const candidates = Array.from(source.matchAll(/[\p{L}\p{N}]+/gu))
        .filter(
          (m) =>
            m[0].length >= 4 &&
            !skip.has(m[0].toLowerCase()) &&
            words(source).filter((w) => w === m[0].toLowerCase()).length === 1,
        )
        .sort((a, b) => b[0].length - a[0].length);
      const chosen = candidates[0];
      if (!chosen) continue;
      answer = chosen[0];
      prompt =
        source.slice(0, chosen.index) +
        "____" +
        source.slice(chosen.index + answer.length);
    }
    if (!prompt || !answer || seen.has(normalize(prompt))) continue;
    seen.add(normalize(prompt));
    cards.push({ id: "c" + cards.length, prompt, answer, source, page });
    if (cards.length >= 120) break;
  }
  return cards;
}
export function record(
  previous: Result | undefined,
  correct: boolean,
  now = Date.now(),
): Result {
  const streak = correct ? (previous?.streak ?? 0) + 1 : 0;
  return {
    attempts: (previous?.attempts ?? 0) + 1,
    missed: (previous?.missed ?? 0) + (correct ? 0 : 1),
    streak,
    due: now + (correct ? (streak === 1 ? 2 : 7) * 86400000 : 600000),
  };
}
export function prioritize(
  cards: Card[],
  results: Entry["results"],
  now = Date.now(),
) {
  function rank(c: Card) {
    const r = results?.[c.id];
    if (!r) return 2;
    if (r.due <= now) return r.streak === 0 ? 0 : 1;
    return r.streak === 0 ? 3 : 4;
  }
  return [...cards].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (results?.[a.id]?.due ?? 0) - (results?.[b.id]?.due ?? 0),
  );
}
export function dateString(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function schedule(text: string, exam: string, today = new Date()) {
  const topics = [
    ...new Set(
      text
        .split(/\n/)
        .map((t) => t.trim().replace(/^([-*•]|\d+[.)])\s+/, ""))
        .filter(Boolean),
    ),
  ];
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    12,
  );
  const end = new Date(exam + "T12:00:00");
  const days = Math.round((end.getTime() - start.getTime()) / 86400000);
  if (
    !Number.isFinite(days) ||
    days < 0 ||
    topics.length > 60 ||
    topics.some((t) => t.length > 160)
  )
    return [];
  return topics.map((title, i) => {
    const date = new Date(start);
    date.setDate(date.getDate() + Math.floor((i * days) / topics.length));
    return { title, date: dateString(date) };
  });
}
