"use client";
import { useState, useRef, useEffect } from "react";

type Review = { approved: boolean; feedback: string; improvedCode?: string; };
type Result = { subtasks: string[]; code: string; review: Review; bandChatId?: string; bandChatUrl?: string; };
type Session = { id: string; task: string; result: Result; timestamp: string; };
type AgentStatus = "idle" | "working" | "done" | "error";
type BandLog = { id: string; agent: string; type: "thought" | "message" | "event" | "room"; content: string; time: string; };
type ChatMsg = { id: string; from: string; to?: string; content: string; time: string; isThought: boolean; };

const glass = (opacity = 0.06) => ({
  background: `rgba(255,255,255,${opacity})`,
  backdropFilter: "blur(24px)",
  WebkitBackdropFilter: "blur(24px)",
  border: "1px solid rgba(255,255,255,0.1)",
});

const AGENTS = [
  { key: "planner", icon: "🗂", name: "Planner", color: "#6366f1", rgb: "99,102,241", desc: "Анализирует и планирует", steps: ["Анализ", "Разбивка", "Отправка"] },
  { key: "developer", icon: "💻", name: "Developer", color: "#8b5cf6", rgb: "139,92,246", desc: "Пишет чистый код", steps: ["Получение", "Написание", "Отправка"] },
  { key: "reviewer", icon: "🔍", name: "Reviewer", color: "#10b981", rgb: "16,185,129", desc: "Проверяет и улучшает", steps: ["Получение", "Проверка", "Ревью"] },
];

const LOG_COLORS: Record<string, string> = {
  Planner: "#6366f1", Developer: "#8b5cf6", Reviewer: "#10b981", Band: "#06b6d4", System: "#ef4444",
};

export default function Home() {
  const [task, setTask] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [statuses, setStatuses] = useState<Record<string, AgentStatus>>({ planner: "idle", developer: "idle", reviewer: "idle" });
  const [activeTab, setActiveTab] = useState<"chat" | "code" | "review">("chat");
  const [logs, setLogs] = useState<BandLog[]>([]);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const chatRef = useRef<HTMLDivElement>(null);
  const logsRef = useRef<HTMLDivElement>(null);

  useEffect(() => { chatRef.current?.scrollTo(0, chatRef.current.scrollHeight); }, [chat]);
  useEffect(() => { logsRef.current?.scrollTo(0, logsRef.current.scrollHeight); }, [logs]);

  function addLog(agent: string, type: BandLog["type"], content: string) {
    setLogs(p => [...p, { id: Date.now() + Math.random() + "", agent, type, content, time: new Date().toLocaleTimeString() }]);
  }

  function addChat(from: string, content: string, isThought: boolean, to?: string) {
    setChat(p => [...p, { id: Date.now() + Math.random() + "", from, to, content, time: new Date().toLocaleTimeString(), isThought }]);
  }

  async function handleSubmit() {
    if (!task.trim() || loading) return;
    setLoading(true);
    setResult(null);
    setSelectedSession(null);
    setLogs([]);
    setChat([]);
    setStatuses({ planner: "idle", developer: "idle", reviewer: "idle" });
    setActiveTab("chat");

    let final = { subtasks: [] as string[], code: "", review: { approved: false, feedback: "" }, bandChatId: "", bandChatUrl: "" };

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task }),
      });

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const chunk of parts) {
          const ev = chunk.match(/^event: (.+)/m)?.[1]?.trim();
          const raw = chunk.match(/^data: (.+)/m)?.[1]?.trim();
          if (!ev || !raw) continue;
          const data = JSON.parse(raw);

          if (ev === "status") {
            setStatuses(s => ({ ...s, [data.agent]: data.status }));
            addLog(data.agent[0].toUpperCase() + data.agent.slice(1), "thought", data.message);
            if (data.agent === "planner" && data.status === "working") addChat("Planner", `Получил задачу: "${task.slice(0, 50)}..." Начинаю анализ.`, true);
            if (data.agent === "developer" && data.status === "working") addChat("Developer", "Получил подзадачи от Planner. Начинаю писать код.", true);
            if (data.agent === "reviewer" && data.status === "working") addChat("Reviewer", "Получил код от Developer. Начинаю проверку.", true);
          }
          if (ev === "band") addLog(data.agent ?? "Band", data.type, data.content);
          if (ev === "subtasks") {
            final.subtasks = data.subtasks;
            setResult({ ...final });
            addChat("Planner", `Подзадачи готовы:\n${data.subtasks.map((t: string, i: number) => `${i + 1}. ${t}`).join("\n")}`, false, "Developer");
          }
          if (ev === "code") {
            final.code = data.code;
            setResult({ ...final });
            addChat("Developer", "Код написан и готов к проверке. Отправляю Reviewer.", false, "Reviewer");
          }
          if (ev === "review") {
            final.review = data.review;
            setResult({ ...final });
            addChat("Reviewer", `${data.review.approved ? "✅ Код одобрен." : "⚠️ Нужны правки."}\n${data.review.feedback.slice(0, 200)}`, false);
          }
          if (ev === "done") {
            final.bandChatId = data.bandChatId;
            final.bandChatUrl = data.bandChatUrl;
            setResult({ ...final });
            setSessions(p => [{ id: Date.now() + "", task, result: final, timestamp: new Date().toLocaleTimeString() }, ...p]);
          }
        }
      }
    } catch (e) {
      addLog("System", "event", "❌ Ошибка: " + String(e));
    } finally {
      setLoading(false);
    }
  }

  const display = selectedSession?.result ?? result;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>

      {/* Header */}
      <header style={{ ...glass(0.04), borderTop: "none", borderLeft: "none", borderRight: "none", borderBottom: "1px solid rgba(255,255,255,0.08)", padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative", width: 42, height: 42 }}>
  <div className="animate-spin-slow" style={{ position: "absolute", inset: -2, borderRadius: 14, background: "linear-gradient(135deg, #6366f1, #8b5cf6, #10b981, #6366f1)", opacity: 0.7 }} />
  <div className="animate-float" style={{ position: "relative", width: 42, height: 42, borderRadius: 13, background: "linear-gradient(135deg, #1e1b4b, #2e1065)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 17, boxShadow: "0 0 24px rgba(99,102,241,0.5)", zIndex: 1 }}>A</div>
</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: "-0.02em" }}>AgentFlow</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginTop: -2 }}>powered by Band</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {display?.bandChatUrl && (
            <a href={display.bandChatUrl} target="_blank" style={{ ...glass(0.06), padding: "7px 14px", borderRadius: 10, fontSize: 12, color: "#06b6d4", textDecoration: "none", display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
              🔗 Band Room
            </a>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "rgba(255,255,255,0.35)" }}>
            <div className="animate-pulse-dot" style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981" }} />
            Online
          </div>
        </div>
      </header>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

        {/* Sidebar */}
        <aside style={{ width: 280, ...glass(0.03), borderTop: "none", borderBottom: "none", borderLeft: "none", display: "flex", flexDirection: "column" }}>

          {/* Sessions */}
          <div style={{ padding: "16px 16px 10px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600 }}>История</div>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {sessions.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", color: "rgba(255,255,255,0.15)", fontSize: 13, marginTop: 12 }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>📭</div>
                Нет сессий
              </div>
            ) : sessions.map(s => (
              <button key={s.id} onClick={() => { setSelectedSession(s); setResult(s.result); }} style={{ width: "100%", textAlign: "left", padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", background: selectedSession?.id === s.id ? "rgba(99,102,241,0.12)" : "transparent", borderLeft: selectedSession?.id === s.id ? "2px solid #6366f1" : "2px solid transparent", cursor: "pointer", transition: "all 0.15s" }}>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.8)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.task}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.25)", marginTop: 3 }}>{s.timestamp}</div>
              </button>
            ))}
          </div>

          {/* Band Live Log */}
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ padding: "12px 16px 8px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600 }}>Band Live</div>
              <div className={loading ? "animate-pulse-dot" : ""} style={{ width: 6, height: 6, borderRadius: "50%", background: loading ? "#06b6d4" : "rgba(255,255,255,0.15)" }} />
            </div>
            <div ref={logsRef} style={{ height: 190, overflowY: "auto", padding: "0 10px 10px", display: "flex", flexDirection: "column", gap: 5 }}>
              {logs.length === 0 ? (
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.15)", textAlign: "center", marginTop: 16 }}>Ожидание...</div>
              ) : logs.map(log => (
                <div key={log.id} className="animate-slide-up" style={{ ...glass(0.04), borderRadius: 9, padding: "7px 10px", display: "flex", gap: 7 }}>
                  <span style={{ fontSize: 11 }}>{{ thought: "💭", message: "💬", event: "⚡", room: "🏠" }[log.type]}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: LOG_COLORS[log.agent] ?? "#fff" }}>{log.agent}</span>
                    <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{log.content}</div>
                  </div>
                  <span style={{ fontSize: 10, color: "rgba(255,255,255,0.15)", flexShrink: 0 }}>{log.time}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main */}
        <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

          {/* Input */}
          <div style={{ padding: "20px 24px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ ...glass(0.05), borderRadius: 18, padding: "4px 4px 4px 18px", display: "flex", alignItems: "flex-end", gap: 10, transition: "all 0.2s", boxShadow: task ? "0 0 0 1.5px rgba(99,102,241,0.4), 0 0 30px rgba(99,102,241,0.1)" : "none" }}>
              <div style={{ paddingBottom: 14, color: "rgba(255,255,255,0.15)", fontSize: 16 }}>✦</div>
              <textarea value={task} onChange={e => setTask(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleSubmit(); }}
                placeholder="Опиши задачу для агентов..."
                rows={2}
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "white", fontSize: 14, resize: "none", fontFamily: "inherit", padding: "14px 0", lineHeight: 1.6 }}
              />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5, padding: "8px 0", flexShrink: 0 }}>
                <span style={{ fontSize: 10, color: "rgba(255,255,255,0.12)" }}>Ctrl+Enter</span>
                <button onClick={handleSubmit} disabled={loading || !task.trim()}
  style={{ padding: "9px 18px", background: loading || !task.trim() ? "rgba(255,255,255,0.05)" : "linear-gradient(135deg, #6366f1, #8b5cf6)", borderRadius: 12, border: "none", cursor: loading || !task.trim() ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 700, color: loading || !task.trim() ? "rgba(255,255,255,0.2)" : "white", fontFamily: "inherit", transition: "all 0.2s", boxShadow: loading || !task.trim() ? "none" : "0 0 20px rgba(99,102,241,0.35)", whiteSpace: "nowrap" }}>
  {loading ? "⏳ Работают..." : "🚀 Запустить"}
</button>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              {["Создай функцию сортировки", "Напиши REST API", "Сделай класс авторизации", "Создай алгоритм поиска"].map(p => (
                <button key={p} onClick={() => setTask(p)}
                  style={{ padding: "4px 12px", borderRadius: 20, fontSize: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.35)", cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}
                  onMouseEnter={e => { const el = e.target as HTMLElement; el.style.background = "rgba(99,102,241,0.12)"; el.style.color = "rgba(255,255,255,0.7)"; el.style.borderColor = "rgba(99,102,241,0.3)"; }}
                  onMouseLeave={e => { const el = e.target as HTMLElement; el.style.background = "rgba(255,255,255,0.04)"; el.style.color = "rgba(255,255,255,0.35)"; el.style.borderColor = "rgba(255,255,255,0.08)"; }}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Agent Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, padding: "18px 24px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
            {AGENTS.map(agent => {
              const status = statuses[agent.key];
              const isWorking = status === "working";
              const isDone = status === "done";
              const step = isWorking ? 1 : isDone ? 3 : 0;
              return (
                <div key={agent.key} style={{ background: `linear-gradient(135deg, rgba(${agent.rgb},0.1), rgba(${agent.rgb},0.03))`, backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", border: `1px solid rgba(${agent.rgb},${isWorking ? 0.4 : isDone ? 0.25 : 0.12})`, borderRadius: 18, padding: 18, transition: "all 0.35s", boxShadow: isWorking ? `0 0 28px rgba(${agent.rgb},0.2)` : "none", position: "relative", overflow: "hidden" }}>
                  {isWorking && <div style={{ position: "absolute", top: -10, right: -10, width: 60, height: 60, borderRadius: "50%", background: agent.color, opacity: 0.07, filter: "blur(15px)" }} />}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 40, height: 40, borderRadius: 11, background: `linear-gradient(135deg, rgba(${agent.rgb},0.3), rgba(${agent.rgb},0.1))`, border: `1.5px solid rgba(${agent.rgb},0.4)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, boxShadow: isWorking ? `0 0 14px rgba(${agent.rgb},0.5)` : "none", transition: "all 0.3s" }}>{agent.icon}</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{agent.name}</div>
                        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)" }}>Band Agent</div>
                      </div>
                    </div>
                    <div style={{ padding: "4px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: isWorking ? "rgba(250,204,21,0.12)" : isDone ? `rgba(${agent.rgb},0.15)` : "rgba(255,255,255,0.05)", color: isWorking ? "#facc15" : isDone ? agent.color : "rgba(255,255,255,0.25)", border: `1px solid ${isWorking ? "rgba(250,204,21,0.25)" : isDone ? `rgba(${agent.rgb},0.3)` : "rgba(255,255,255,0.07)"}`, display: "flex", alignItems: "center", gap: 5 }}>
                      <div className={isWorking ? "animate-pulse-dot" : ""} style={{ width: 5, height: 5, borderRadius: "50%", background: isWorking ? "#facc15" : isDone ? agent.color : "rgba(255,255,255,0.2)" }} />
                      {isWorking ? "Работает" : isDone ? "Готово" : status === "error" ? "Ошибка" : "Ожидание"}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.35)", marginBottom: 14 }}>{agent.desc}</div>
                  <div style={{ display: "flex", gap: 5 }}>
                    {agent.steps.map((s, i) => (
                      <div key={i} style={{ flex: 1 }}>
                        <div style={{ height: 2.5, borderRadius: 3, marginBottom: 4, background: i < step ? agent.color : "rgba(255,255,255,0.08)", transition: "background 0.4s" }} />
                        <div style={{ fontSize: 10, color: i < step ? agent.color : "rgba(255,255,255,0.2)", textAlign: "center", transition: "color 0.4s" }}>{s}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Results */}
          {display ? (
            <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
              {/* Tabs */}
              <div style={{ display: "flex", gap: 6, marginBottom: 20, ...glass(0.04), borderRadius: 14, padding: 4, width: "fit-content" }}>
                {(["chat", "code", "review"] as const).map(tab => (
                  <button key={tab} onClick={() => setActiveTab(tab)}
                    style={{ padding: "8px 18px", borderRadius: 11, fontSize: 13, fontWeight: 600, cursor: "pointer", border: "none", fontFamily: "inherit", transition: "all 0.2s", background: activeTab === tab ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "transparent", color: activeTab === tab ? "white" : "rgba(255,255,255,0.35)", boxShadow: activeTab === tab ? "0 0 16px rgba(99,102,241,0.35)" : "none" }}>
                    {tab === "chat" ? "💬 Чат" : tab === "code" ? "💻 Код" : "🔍 Ревью"}
                  </button>
                ))}
              </div>

              {/* Chat */}
              {activeTab === "chat" && (
                <div ref={chatRef} className="animate-slide-up" style={{ display: "flex", flexDirection: "column", gap: 14, maxHeight: 420, overflowY: "auto" }}>
                  {chat.length === 0 ? (
                    <div style={{ textAlign: "center", color: "rgba(255,255,255,0.15)", padding: 40 }}>
                      <div style={{ fontSize: 40, marginBottom: 10 }}>💬</div>
                      <div>Запусти задачу чтобы увидеть диалог агентов</div>
                    </div>
                  ) : chat.map(msg => {
                    const agent = AGENTS.find(a => a.name === msg.from);
                    return (
                      <div key={msg.id} className="animate-slide-up" style={{ display: "flex", gap: 12 }}>
                        <div style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, background: `linear-gradient(135deg, rgba(${agent?.rgb ?? "255,255,255"},0.25), rgba(${agent?.rgb ?? "255,255,255"},0.08))`, border: `1.5px solid rgba(${agent?.rgb ?? "255,255,255"},0.3)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>
                          {agent?.icon ?? "🤖"}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: 13, color: agent?.color ?? "#fff" }}>{msg.from}</span>
                            {msg.to && <><span style={{ color: "rgba(255,255,255,0.2)", fontSize: 12 }}>→</span><span style={{ fontSize: 12, color: AGENTS.find(a => a.name === msg.to)?.color ?? "#fff", fontWeight: 600 }}>@{msg.to}</span></>}
                            {msg.isThought && <span style={{ fontSize: 10, color: "rgba(255,255,255,0.25)", background: "rgba(255,255,255,0.05)", padding: "2px 8px", borderRadius: 10 }}>💭 мысль</span>}
                            <span style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", marginLeft: "auto" }}>{msg.time}</span>
                          </div>
                          <div style={{ background: msg.isThought ? "rgba(255,255,255,0.03)" : `rgba(${agent?.rgb ?? "255,255,255"},0.08)`, border: `1px solid ${msg.isThought ? "rgba(255,255,255,0.06)" : `rgba(${agent?.rgb ?? "255,255,255"},0.18)`}`, borderRadius: "4px 14px 14px 14px", padding: "10px 14px", fontSize: 13, color: msg.isThought ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.85)", lineHeight: 1.65, fontStyle: msg.isThought ? "italic" : "normal", whiteSpace: "pre-wrap" }}>
                            {msg.content}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Code */}
              {activeTab === "code" && (
                <div className="animate-slide-up" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ background: "rgba(99,102,241,0.08)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 16, padding: 18 }}>
                    <div style={{ color: "#6366f1", fontWeight: 700, fontSize: 13, marginBottom: 14 }}>🗂 Подзадачи</div>
                    {(display.subtasks ?? []).map((t, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, marginBottom: 8 }}>
                        <span style={{ color: "rgba(99,102,241,0.6)", fontSize: 12, width: 18, flexShrink: 0 }}>{i + 1}.</span>
                        <span style={{ color: "rgba(255,255,255,0.75)", fontSize: 13 }}>{t}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, overflow: "hidden" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                      <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, fontWeight: 600 }}>💻 Код от Developer</span>
                      <button onClick={() => navigator.clipboard.writeText(display.code)} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "4px 12px", fontSize: 11, color: "rgba(255,255,255,0.5)", cursor: "pointer", fontFamily: "inherit" }}>Копировать</button>
                    </div>
                    <pre style={{ padding: 18, fontSize: 12.5, color: "rgba(255,255,255,0.82)", overflowX: "auto", whiteSpace: "pre-wrap", maxHeight: 340, fontFamily: "'Fira Code', 'Consolas', monospace", lineHeight: 1.6 }}>{display.code}</pre>
                  </div>
                </div>
              )}

              {/* Review */}
              {activeTab === "review" && (
                <div className="animate-slide-up" style={{ background: display.review?.approved ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", border: `1px solid ${display.review?.approved ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)"}`, borderRadius: 18, padding: 22, boxShadow: display.review?.approved ? "0 0 30px rgba(16,185,129,0.1)" : "0 0 30px rgba(239,68,68,0.1)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    <span style={{ fontSize: 22 }}>🔍</span>
                    <span style={{ fontWeight: 700, fontSize: 16, color: display.review?.approved ? "#10b981" : "#ef4444" }}>
                      {display.review?.approved ? "✅ Код одобрен" : "⚠️ Нужны правки"}
                    </span>
                  </div>
                  <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 13.5, lineHeight: 1.75 }}>{display.review?.feedback}</p>
                  {display.review?.improvedCode && (
                    <div style={{ background: "rgba(0,0,0,0.3)", borderRadius: 12, padding: 14, marginTop: 18 }}>
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginBottom: 10 }}>Улучшенный код:</div>
                      <pre style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", overflowX: "auto", whiteSpace: "pre-wrap", fontFamily: "'Fira Code', monospace" }}>{display.review.improvedCode}</pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="animate-float" style={{ textAlign: "center", color: "rgba(255,255,255,0.15)" }}>
              <div style={{ position: "relative", display: "inline-block", marginBottom: 20 }}>
                <div style={{ fontSize: 72 }} className="animate-float">🤖</div>
                <div style={{ position: "absolute", inset: -10, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.12), transparent)", filter: "blur(10px)" }} />
              </div>
              <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em", color: "rgba(255,255,255,0.2)" }}>Введи задачу и запусти агентов</div>
              <div style={{ fontSize: 13, marginTop: 8, color: "rgba(255,255,255,0.08)" }}>Ctrl+Enter для быстрого запуска</div>
              <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 20 }}>
                {["🗂 Plan", "💻 Code", "🔍 Review"].map((s, i) => (
                  <div key={i} style={{ padding: "6px 14px", borderRadius: 20, fontSize: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.2)" }}>{s}</div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}