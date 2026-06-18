import { ask } from "@/lib/groq";

export async function developerAgent(subtasks: string[]): Promise<string> {
  const prompt = `You are a senior developer.
Write clean, working code to complete these subtasks.
Return ONLY the code, no explanations outside comments.
Subtasks:
${subtasks.map((t, i) => `${i + 1}. ${t}`).join("\n")}`;

  return await ask(prompt);
}