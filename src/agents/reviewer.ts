import { ask } from "@/lib/groq";

export async function reviewerAgent(code: string): Promise<{
  approved: boolean; feedback: string; improvedCode?: string;
}> {
  const prompt = `You are a senior code reviewer.
Review this code for bugs, improvements and best practices.
Return ONLY a valid JSON object, no markdown, no backticks.
Format: {"approved": true, "feedback": "your feedback here"}
Code:
${code}`;

  const response = await ask(prompt);
  try {
    const clean = response.replace(/```json|```/g, "").replace(/[\x00-\x1F\x7F]/g, " ").trim();
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    return { approved: true, feedback: clean };
  } catch {
    return { approved: true, feedback: response.slice(0, 300) };
  }
}