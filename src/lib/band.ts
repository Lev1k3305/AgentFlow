const BASE = "https://app.band.ai/api/v1";

export async function createBandChat(apiKey: string): Promise<string> {
  const res = await fetch(`${BASE}/agent/chats`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": apiKey },
    body: JSON.stringify({ chat: {} }),
  });
  const data = await res.json();
  return data.data?.id;
}

export async function addParticipant(chatId: string, handle: string, apiKey: string) {
  await fetch(`${BASE}/agent/chats/${chatId}/participants`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": apiKey },
    body: JSON.stringify({ participant: { handle } }),
  });
}

export async function sendMessage(chatId: string, content: string, mentions: { id: string; name: string; handle: string }[], apiKey: string) {
  await fetch(`${BASE}/agent/chats/${chatId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": apiKey },
    body: JSON.stringify({ message: { content, mentions } }),
  });
}

export async function sendEvent(chatId: string, content: string, type: "thought" | "tool_call" | "tool_result" | "error", apiKey: string) {
  await fetch(`${BASE}/agent/chats/${chatId}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": apiKey },
    body: JSON.stringify({ event: { content, message_type: type } }),
  });
}