interface Session {
  prompt(input: string, options: { signal: AbortSignal }): Promise<string>;
  destroy(): void;
}
interface Model {
  availability(): Promise<string>;
  create(options: {
    signal: AbortSignal;
    initialPrompts: { role: string; content: string }[];
  }): Promise<Session>;
}
const model = (globalThis as typeof globalThis & { LanguageModel?: Model })
  .LanguageModel;

export async function tutorReady() {
  try {
    return !!model && (await model.availability()) === "available";
  } catch {
    return false;
  }
}

export async function explain(
  question: string,
  context: { prompt: string; reason?: string }[],
  signal: AbortSignal,
) {
  if (!model) throw new Error("No local model");
  const system =
    "You are EVO, a student tutor. Give one concise explanation, one worked example and a question to check understanding. Say when unsure. Never claim to change the workspace.";
  const session = await model.create({
    signal,
    initialPrompts: [
      { role: "system", content: system },
      ...context.slice(-3).flatMap((t) =>
        t.reason
          ? [
              { role: "user", content: t.prompt.slice(0, 500) },
              { role: "assistant", content: t.reason.slice(0, 800) },
            ]
          : [],
      ),
    ],
  });
  try {
    const answer = (await session.prompt(question, { signal })).trim();
    if (!answer) throw new Error("Empty response");
    return answer.slice(0, 4000);
  } finally {
    session.destroy();
  }
}
