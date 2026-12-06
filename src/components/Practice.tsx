import { useEffect, useRef, useState, type FormEvent } from "react";
import { useStore } from "../store";
import { Icon } from "./Icons";
import { SectionHead } from "./ui";

type Game = "sprint" | "words";

export default function Practice() {
  const { state, recordPractice, saveSprint } = useStore();
  const [game, setGame] = useState<Game>("sprint");
  const [running, setRunning] = useState(false);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Mashqlar</h1>
          <p className="muted">Qisqa o'yinlar bilan miyani qizdiring — har to'g'ri javob XP</p>
        </div>
        <div className="exam-summary">
          <span className="pill">
            <Icon name="bolt" size={15} /> {state.practiceCorrect} to'g'ri javob
          </span>
          <span className="pill">
            <Icon name="trophy" size={15} /> Rekord: {state.bestSprint} ball
          </span>
        </div>
      </div>

      <div className="segmented">
        <button className={game === "sprint" ? "active" : ""} onClick={() => setGame("sprint")} disabled={running}>
          <Icon name="bolt" size={16} /> Tez hisob
        </button>
        <button className={game === "words" ? "active" : ""} onClick={() => setGame("words")} disabled={running}>
          <Icon name="book" size={16} /> So'z o'yini
        </button>
      </div>

      {game === "sprint" ? (
        <Sprint
          onFinish={(correct) => {
            recordPractice(correct);
            saveSprint(correct);
            setRunning(false);
          }}
          onStart={() => setRunning(true)}
        />
      ) : (
        <WordGame
          onFinish={(correct) => {
            recordPractice(correct);
            setRunning(false);
          }}
          onStart={() => setRunning(true)}
        />
      )}

      <SectionHead title="Nega mashq muhim?" sub="Ilmiy faktlar" />
      <div className="facts">
        <div className="card fact">
          <span>🧠</span>
          <div>
            <strong>Faol eslash</strong>
            <p className="muted small">
              Test va mashq orqali eslash, oddiy o'qishdan 2 barobar samaraliroq.
            </p>
          </div>
        </div>
        <div className="card fact">
          <span>⏱️</span>
          <div>
            <strong>Vaqt bosimi</strong>
            <p className="muted small">
              Qisqa taymer bilan ishlash diqqatni sezilarli oshiradi.
            </p>
          </div>
        </div>
        <div className="card fact">
          <span>🔥</span>
          <div>
            <strong>Seriya effekti</strong>
            <p className="muted small">
              Ketma-ket to'g'ri javoblar ballni ko'paytiradi — streakni saqlang!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function makeQuestion(): { text: string; answer: number } {
  const ops = ["+", "−", "×"];
  const op = ops[Math.floor(Math.random() * ops.length)];
  if (op === "×") {
    const a = 2 + Math.floor(Math.random() * 11);
    const b = 2 + Math.floor(Math.random() * 11);
    return { text: `${a} × ${b}`, answer: a * b };
  }
  const a = 10 + Math.floor(Math.random() * 60);
  const b = 5 + Math.floor(Math.random() * 40);
  if (op === "+") return { text: `${a} + ${b}`, answer: a + b };
  const [big, small] = a > b ? [a, b] : [b, a];
  return { text: `${big} − ${small}`, answer: big - small };
}

function Sprint({ onFinish, onStart }: { onFinish: (correct: number) => void; onStart: () => void }) {
  const [q, setQ] = useState(makeQuestion);
  const [value, setValue] = useState("");
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [left, setLeft] = useState(60);
  const [phase, setPhase] = useState<"idle" | "play" | "over">("idle");
  const [flash, setFlash] = useState<"" | "ok" | "no">("");
  const inputRef = useRef<HTMLInputElement>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (phase !== "play") return;
    const t = window.setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          setPhase("over");
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  useEffect(() => {
    // Guard: the parent re-renders after saving, which used to re-fire this
    // effect and award the same practice round over and over.
    if (phase !== "over" || finishedRef.current) return;
    finishedRef.current = true;
    onFinish(correct);
  }, [phase, correct, onFinish]);

  useEffect(() => {
    if (phase === "play") inputRef.current?.focus();
  }, [phase, q]);

  const start = () => {
    finishedRef.current = false;
    setScore(0);
    setCorrect(0);
    setStreak(0);
    setLeft(60);
    setValue("");
    setQ(makeQuestion());
    setPhase("play");
    onStart();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phase !== "play" || value.trim() === "") return;
    const ok = Number(value) === q.answer;
    if (ok) {
      const bonus = 1 + Math.min(3, Math.floor(streak / 3));
      setScore((s) => s + bonus);
      setCorrect((c) => c + 1);
      setStreak((s) => s + 1);
      setFlash("ok");
    } else {
      setStreak(0);
      setFlash("no");
    }
    window.setTimeout(() => setFlash(""), 260);
    setValue("");
    setQ(makeQuestion());
  };

  return (
    <div className={`game-card card sprint ${flash}`}>
      <div className="game-top">
        <div className="duel-score">
          <span className="muted tiny">BALL</span>
          <strong className="mono">{score}</strong>
        </div>
        <div className="duel-timer">
          <span className="mono">{left}s</span>
          <div className="timer-bar">
            <span style={{ width: `${(left / 60) * 100}%` }} />
          </div>
        </div>
        <div className="duel-score">
          <span className="muted tiny">STREAK</span>
          <strong className="mono">🔥 {streak}</strong>
        </div>
      </div>

      {phase === "idle" && (
        <div className="game-center">
          <span className="big-emoji">⚡</span>
          <h2>60 soniyalik tez hisob</h2>
          <p className="muted">
            Imkon qadar ko'p misolni to'g'ri yeching. Ketma-ket to'g'ri javoblar ballni
            ko'paytiradi.
          </p>
          <button className="btn primary" onClick={start}>
            O'yinni boshlash <Icon name="play" size={16} />
          </button>
        </div>
      )}

      {phase === "play" && (
        <div className="game-center">
          <div className="sprint-q mono">{q.text} = ?</div>
          <form className="sprint-form" onSubmit={submit}>
            <input
              ref={inputRef}
              type="number"
              className="sprint-input mono"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="javob"
              inputMode="numeric"
            />
            <button className="btn lime" type="submit">
              <Icon name="check" size={18} />
            </button>
          </form>
          <p className="muted small">Enter tugmasi bilan yuboring</p>
        </div>
      )}

      {phase === "over" && (
        <div className="game-center">
          <span className="big-emoji">🏁</span>
          <h2>{correct} ta to'g'ri javob</h2>
          <p className="muted">
            Ball: <strong className="mono">{score}</strong> · +{correct * 8} XP
          </p>
          <button className="btn primary" onClick={start}>
            Yana o'ynash <Icon name="arrow-right" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

const wordBank = [
  { en: "improve", uz: "yaxshilash" },
  { en: "achieve", uz: "erishmoq" },
  { en: "confident", uz: "ishonchli" },
  { en: "knowledge", uz: "bilim" },
  { en: "challenge", uz: "qiyinchilik" },
  { en: "purpose", uz: "maqsad" },
  { en: "effort", uz: "harakat" },
  { en: "success", uz: "muvaffaqiyat" },
  { en: "patient", uz: "sabrli" },
  { en: "curious", uz: "qiziquvchan" },
  { en: "skill", uz: "ko'nikma" },
  { en: "decision", uz: "qaror" },
  { en: "research", uz: "tadqiqot" },
  { en: "advantage", uz: "afzallik" },
  { en: "memory", uz: "xotira" },
  { en: "focus", uz: "diqqat" },
];

type WordQ = { en: string; options: string[]; answer: number };

function makeWord(): WordQ {
  const target = wordBank[Math.floor(Math.random() * wordBank.length)];
  const wrong = [...wordBank]
    .filter((w) => w.uz !== target.uz)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map((w) => w.uz);
  const options = [...wrong, target.uz].sort(() => Math.random() - 0.5);
  return { en: target.en, options, answer: options.indexOf(target.uz) };
}

function WordGame({ onFinish, onStart }: { onFinish: (correct: number) => void; onStart: () => void }) {
  const [q, setQ] = useState<WordQ>(makeWord);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [left, setLeft] = useState(45);
  const [phase, setPhase] = useState<"idle" | "play" | "over">("idle");
  const [picked, setPicked] = useState<number | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (phase !== "play") return;
    const t = window.setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          setPhase("over");
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "over" || finishedRef.current) return;
    finishedRef.current = true;
    onFinish(correct);
  }, [phase, correct, onFinish]);

  const start = () => {
    finishedRef.current = false;
    setScore(0);
    setCorrect(0);
    setLeft(45);
    setPicked(null);
    setQ(makeWord());
    setPhase("play");
    onStart();
  };

  const pick = (i: number) => {
    if (picked !== null || phase !== "play") return;
    setPicked(i);
    const ok = i === q.answer;
    if (ok) {
      setCorrect((c) => c + 1);
      setScore((s) => s + 1);
    }
    window.setTimeout(() => {
      setPicked(null);
      setQ(makeWord());
    }, 480);
  };

  return (
    <div className="game-card card">
      <div className="game-top">
        <div className="duel-score">
          <span className="muted tiny">BALL</span>
          <strong className="mono">{score}</strong>
        </div>
        <div className="duel-timer">
          <span className="mono">{left}s</span>
          <div className="timer-bar">
            <span style={{ width: `${(left / 45) * 100}%` }} />
          </div>
        </div>
        <div className="duel-score">
          <span className="muted tiny">TO'G'RI</span>
          <strong className="mono">{correct}</strong>
        </div>
      </div>

      {phase === "idle" && (
        <div className="game-center">
          <span className="big-emoji">📖</span>
          <h2>So'z o'yini</h2>
          <p className="muted">
            Ingliz so'zining to'g'ri o'zbekcha tarjimasini tanlang. 45 soniya!
          </p>
          <button className="btn primary" onClick={start}>
            Boshlash <Icon name="play" size={16} />
          </button>
        </div>
      )}

      {phase === "play" && (
        <div className="game-center">
          <div className="word-q">{q.en}</div>
          <div className="word-options">
            {q.options.map((opt, i) => {
              let cls = "option";
              if (picked !== null) {
                if (i === q.answer) cls += " correct";
                else if (i === picked) cls += " wrong";
              }
              return (
                <button key={i} className={cls} onClick={() => pick(i)}>
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="game-center">
          <span className="big-emoji">🏁</span>
          <h2>{correct} ta to'g'ri tarjima</h2>
          <p className="muted">+{correct * 8} XP</p>
          <button className="btn primary" onClick={start}>
            Yana o'ynash <Icon name="arrow-right" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
