import { ask } from "@/lib/groq";

export async function plannerAgent(task: string): Promise<string[]> {
  const prompt = `You are a senior software architect.
Break down this coding task into 3-5 clear subtasks.
Return ONLY a JSON array of strings, no markdown, no backticks.
Example: ["subtask 1", "subtask 2", "subtask 3"]
Task: ${task}`;

  const response = await ask(prompt);
  try {
    const clean = response.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);
    if (Array.isArray(parsed)) return parsed;
    return [clean];
  } catch {
    return response.split("\n").filter(l => l.trim()).slice(0, 5);
  }
}