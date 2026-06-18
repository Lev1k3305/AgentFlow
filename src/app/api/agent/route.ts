import { NextRequest } from "next/server";
import { plannerAgent } from "@/agents/planner";
import { developerAgent } from "@/agents/developer";
import { reviewerAgent } from "@/agents/reviewer";
import { createBandChat, addParticipant, sendMessage, sendEvent } from "@/lib/band";
import { saveSession } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const { task } = await req.json();
  if (!task) return new Response("Task is required", { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function send(event: string, data: object) {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      }

      try {
        const PLANNER_KEY = process.env.BAND_PLANNER_API_KEY!;
        const DEVELOPER_KEY = process.env.BAND_DEVELOPER_API_KEY!;
        const REVIEWER_KEY = process.env.BAND_REVIEWER_API_KEY!;
        const DEVELOPER_ID = process.env.BAND_DEVELOPER_ID!;
        const REVIEWER_ID = process.env.BAND_REVIEWER_ID!;
        const DEVELOPER_HANDLE = process.env.BAND_DEVELOPER_HANDLE!.replace("@zakisevaldiar775/", "");
        const REVIEWER_HANDLE = process.env.BAND_REVIEWER_HANDLE!.replace("@zakisevaldiar775/", "");

        send("status", { agent: "planner", status: "working", message: "Создаю комнату в Band..." });
        const chatId = await createBandChat(PLANNER_KEY);
        await addParticipant(chatId, DEVELOPER_HANDLE, PLANNER_KEY);
        await addParticipant(chatId, REVIEWER_HANDLE, PLANNER_KEY);
        send("band", { type: "room", content: `Комната создана: ${chatId.slice(0, 8)}...` });

        send("status", { agent: "planner", status: "working", message: "Разбиваю задачу..." });
        await sendEvent(chatId, `Анализирую задачу: ${task}`, "thought", PLANNER_KEY);
        const subtasks = await plannerAgent(task);
        send("subtasks", { subtasks });
        await sendMessage(chatId, `@${DEVELOPER_HANDLE} Задача: "${task}"\n\nПодзадачи:\n${subtasks.map((t, i) => `${i + 1}. ${t}`).join("\n")}`, [{ id: DEVELOPER_ID, name: "Developer", handle: DEVELOPER_HANDLE }], PLANNER_KEY);
        send("status", { agent: "planner", status: "done", message: "Готово ✓" });
        send("band", { type: "message", agent: "Planner", content: "Подзадачи → @Developer" });

        send("status", { agent: "developer", status: "working", message: "Пишу код..." });
        await sendEvent(chatId, "Получил подзадачи, пишу код", "thought", DEVELOPER_KEY);
        const code = await developerAgent(subtasks);
        send("code", { code });
        await sendMessage(chatId, `@${REVIEWER_HANDLE} Код готов:\n\`\`\`\n${code.slice(0, 500)}\n\`\`\``, [{ id: REVIEWER_ID, name: "Reviewer", handle: REVIEWER_HANDLE }], DEVELOPER_KEY);
        send("status", { agent: "developer", status: "done", message: "Готово ✓" });
        send("band", { type: "message", agent: "Developer", content: "Код → @Reviewer" });

        send("status", { agent: "reviewer", status: "working", message: "Проверяю код..." });
        await sendEvent(chatId, "Проверяю код от Developer", "thought", REVIEWER_KEY);
        const review = await reviewerAgent(code);
        send("review", { review });
        await sendEvent(chatId, `${review.approved ? "✅ Одобрено" : "⚠️ Правки"}: ${review.feedback.slice(0, 200)}`, "tool_result", REVIEWER_KEY);
        send("status", { agent: "reviewer", status: "done", message: "Готово ✓" });
        send("band", { type: "event", agent: "Reviewer", content: `${review.approved ? "✅ Одобрено" : "⚠️ Правки"}` });

        await saveSession({ task, subtasks, code, review, band_chat_id: chatId, band_chat_url: `https://app.band.ai/chats/${chatId}` });
        send("done", { bandChatId: chatId, bandChatUrl: `https://app.band.ai/chats/${chatId}` });

      } catch (error) {
        send("error", { message: String(error) });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" },
  });
}