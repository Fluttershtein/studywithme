import { useEffect, useRef, useState } from "react";
import { askTutor, type TutorTurn } from "../ai";
import { useStore } from "../store";
import { Icon } from "./Icons";
import { RichText } from "./ui";

type Msg = { id: string; role: "ai" | "user"; text: string; source?: "ai" | "local" };

const greeting =
  "Salom! Men **StudyWithMe AI ustoziman** 🤖\n\nMenga istalgan fandan savol berishingiz, qiyin mavzuni tushuntirishimni so'rashingiz yoki shaxsiy o'quv reja tuzishimni so'rashingiz mumkin.\n\nNimadan boshlaymiz?";

export default function Tutor() {
  const { state, bump, notify } = useStore();
  const [messages, setMessages] = useState<Msg[]>([{ id: "init", role: "ai", text: greeting }]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [localOnly, setLocalOnly] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, typing]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const send = async (value?: string) => {
    const question = (value ?? text).trim();
    if (!question || typing) return;
    const userMsg: Msg = { id: `u-${Date.now()}`, role: "user", text: question };
    const history: TutorTurn[] = messages
      .filter((m) => m.id !== "init")
      .map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, userMsg]);
    setText("");
    setTyping(true);

    const reply = await askTutor(question, history);
    setMessages((prev) => [
      ...prev,
      { id: `a-${Date.now()}`, role: "ai", text: reply.text, source: reply.source },
    ]);
    setLocalOnly(reply.source === "local");
    setTyping(false);
    bump("ai");
  };

  const clear = () => {
    setMessages([{ id: "init", role: "ai", text: greeting }]);
    notify("Suhbat tozalandi", "🧹");
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>AI ustoz</h1>
          <p className="muted">24/7 shaxsiy repetitor — har qanday savolga javob</p>
        </div>
        <button className="btn ghost sm" onClick={clear}>
          <Icon name="x" size={15} /> Suhbatni tozalash
        </button>
      </div>

      <div className="tutor-layout">
        <div className="card tutor-chat">
          <div className="tutor-head">
            <span className="ai-avatar">
              <Icon name="sparkles" size={20} />
            </span>
            <div>
              <strong>StudyAI</strong>
              <p className="muted tiny">Onlayn · o'zbek tilida</p>
            </div>
            <span className="pill soft">
              <span className="live-dot" /> Faol
            </span>
          </div>

          <div className="tutor-body">
            {messages.map((m) => (
              <div className={`bubble-row ${m.role}`} key={m.id}>
                {m.role === "ai" && (
                  <span className="ai-avatar sm">
                    <Icon name="sparkles" size={15} />
                  </span>
                )}
                <div className={`bubble ${m.role}`}>
                  <RichText text={m.text} />
                </div>
              </div>
            ))}
            {typing && (
              <div className="bubble-row ai">
                <span className="ai-avatar sm">
                  <Icon name="sparkles" size={15} />
                </span>
                <div className="bubble ai typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="chat-composer">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder="Savolingizni yozing..."
              disabled={typing}
            />
            <button className="btn primary" onClick={() => void send()} disabled={typing}>
              <Icon name="send" size={17} /> Yuborish
            </button>
          </div>
          {localOnly && (
            <p className="muted tiny tutor-note">
              AI kaliti qo'shilmagan — hozir ichki bilim bazasi javob beryapti. Administrator API kalitini
              qo'shsa, javoblar to'liq AI tahliliga o'tadi.
            </p>
          )}
        </div>

        <aside className="tutor-side">
          <div className="card">
            <h3>AI ustoz nima qila oladi?</h3>
            <ul className="feature-list">
              <li>
                <Icon name="check" size={15} /> Har qanday mavzuni tushuntiradi
              </li>
              <li>
                <Icon name="check" size={15} /> Misollarni qadam-baqadam yechadi
              </li>
              <li>
                <Icon name="check" size={15} /> Shaxsiy o'quv reja tuzadi
              </li>
              <li>
                <Icon name="check" size={15} /> Test savollarini beradi
              </li>
              <li>
                <Icon name="check" size={15} /> Motivatsiya beradi
              </li>
            </ul>
          </div>
          <div className="card tutor-you">
            <span className="muted small">Bugungi suhbatlar</span>
            <strong className="mono big">{state.progress.ai ?? 0}</strong>
            <p className="muted tiny">Har bir suhbat uchun +30 XP vazifa</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
