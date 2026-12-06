import { useEffect, useRef, useState } from "react";
import { getTests, type Test, type TestQuestion } from "../api";
import { formatUzDateTime } from "../format";
import { useStore } from "../store";
import { Icon } from "./Icons";
import { Ring, SectionHead } from "./ui";

export default function Exams() {
  const { state, recordTest } = useStore();
  const [tests, setTests] = useState<Test[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Test | null>(null);
  const [quiz, setQuiz] = useState<{ qs: TestQuestion[] } | null>(null);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);

  const finishRef = useRef<() => void>(() => {});
  const finishedRef = useRef(false);

  useEffect(() => {
    getTests()
      .then((r) => setTests(r.tests))
      .catch(() => setTests([]))
      .finally(() => setLoading(false));
  }, []);

  const start = (t: Test) => {
    const qs = [...t.questions];
    finishedRef.current = false;
    setSelected(t);
    setQuiz({ qs });
    setIdx(0);
    setPicked(null);
    setAnswers(Array(qs.length).fill(-1));
    setLeft(Math.max(5, qs.length) * 60);
    setDone(false);
  };

  const close = () => {
    setQuiz(null);
    setSelected(null);
    setDone(false);
  };

  finishRef.current = () => {
    if (finishedRef.current || !quiz) return;
    finishedRef.current = true;
    const correct = answers.filter((a, i) => a === quiz.qs[i].answer).length;
    recordTest(correct, quiz.qs.length);
    setDone(true);
  };

  useEffect(() => {
    if (!quiz || done) return;
    const t = window.setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          finishRef.current();
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [quiz, done]);

  const choose = (i: number) => {
    if (picked !== null || done) return;
    setPicked(i);
    setAnswers((prev) => {
      const copy = [...prev];
      copy[idx] = i;
      return copy;
    });
  };

  const nextQuestion = () => {
    if (!quiz) return;
    if (idx < quiz.qs.length - 1) {
      setIdx(idx + 1);
      setPicked(null);
    } else {
      finishRef.current();
    }
  };

  if (quiz && !done) {
    const q = quiz.qs[idx];
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    return (
      <div className="page">
        <div className="quiz">
          <div className="quiz-head card">
            <div className="quiz-meta">
              <span className="pill">Savol {idx + 1}/{quiz.qs.length}</span>
              <span className="pill soft">{selected?.title}</span>
            </div>
            <div className={`timer mono ${left <= 30 ? "warn" : ""}`}>
              <Icon name="clock" size={16} /> {mm}:{ss}
            </div>
          </div>
          <div className="q-progress">
            {quiz.qs.map((_, i) => (
              <span key={i} className={i < idx ? "past" : i === idx ? "now" : ""} />
            ))}
          </div>

          <div className="card q-card">
            <h2 className="q-text">{q.q}</h2>
            <div className="options">
              {q.options.map((opt, i) => {
                let cls = "option";
                if (picked !== null) {
                  if (i === q.answer) cls += " correct";
                  else if (i === picked) cls += " wrong";
                }
                return (
                  <button key={i} className={cls} onClick={() => choose(i)} disabled={picked !== null}>
                    <span className="opt-letter">{"ABCD"[i]}</span>
                    <span>{opt}</span>
                    {picked !== null && i === q.answer && <Icon name="check" size={18} />}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className={`explain ${picked === q.answer ? "ok" : "no"}`}>
                <strong>{picked === q.answer ? "To'g'ri! 🎉" : "Xato 😕"}</strong>
                {q.explain && <p>{q.explain}</p>}
              </div>
            )}
            <div className="quiz-foot">
              <span className="muted small">
                {answers.filter((a, i) => i <= idx && a === quiz.qs[i].answer).length} ta to'g'ri
              </span>
              <button className="btn primary" onClick={nextQuestion} disabled={picked === null}>
                {idx === quiz.qs.length - 1 ? "Yakunlash" : "Keyingi savol"}{" "}
                <Icon name="arrow-right" size={17} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (quiz && done) {
    const correct = answers.filter((a, i) => a === quiz.qs[i].answer).length;
    const pct = Math.round((correct / quiz.qs.length) * 100);
    return (
      <div className="page">
        <div className="result card">
          <Ring percent={pct} size={150} stroke={12}>
            <span className="ring-value">{correct}</span>
            <span className="ring-label">/ {quiz.qs.length} to'g'ri</span>
          </Ring>
          <h2>{pct >= 80 ? "Ajoyib natija! 🏆" : pct >= 50 ? "Yaxshi harakat! 💪" : "Yana urinib ko'ring 🌱"}</h2>
          <p className="muted">
            {pct}% natija · +{correct * 20} XP · {correct * 5} tanga
          </p>
          <div className="row gap">
            <button className="btn primary" onClick={() => selected && start(selected)}>
              Yana ishlash
            </button>
            <button className="btn ghost" onClick={close}>
              Testlarga qaytish
            </button>
          </div>
        </div>
      </div>
    );
  }

  const avg =
    state.tests.length > 0
      ? Math.round(
          (state.tests.reduce((n, t) => n + t.correct / t.total, 0) / state.tests.length) * 100
        )
      : 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Testlar va imtihonlar</h1>
          <p className="muted">Admin tuzgan testlarni yeching — har bir to'g'ri javob uchun XP</p>
        </div>
        <div className="exam-summary">
          <span className="pill">
            <Icon name="chart" size={15} /> O'rtacha: {avg}%
          </span>
          <span className="pill">
            <Icon name="exam" size={15} /> {state.tests.length} urinish
          </span>
        </div>
      </div>

      {loading ? (
        <p className="muted">Yuklanmoqda...</p>
      ) : tests.length === 0 ? (
        <div className="card empty-state">
          <span className="big-emoji">📝</span>
          <h2>Hali test yo'q</h2>
          <p className="muted">Admin panel orqali birinchi testni qo'shing.</p>
        </div>
      ) : (
        <div className="mode-grid">
          {tests.map((t) => (
            <div className="mode-card card" key={t.id}>
              <span className="mode-icon" style={{ color: "#7c5cff", background: "#7c5cff18" }}>
                <Icon name="exam" size={24} />
              </span>
              <h3>{t.title}</h3>
              <p className="muted small">{t.description || "Test"}</p>
              <div className="mode-meta">
                <span className="muted small">
                  {t.questions.length} savol
                </span>
              </div>
              <button className="btn primary block" onClick={() => start(t)}>
                Boshlash <Icon name="arrow-right" size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <SectionHead title="Oxirgi natijalar" sub="O'sishingizni kuzatib boring" />
      <div className="history-list">
        {state.tests.length === 0 && (
          <div className="card empty">
            <p className="muted">Hali test yechmagansiz. Birinchi testni boshlang! 🚀</p>
          </div>
        )}
        {state.tests.map((t, i) => (
          <div className="history-row card" key={i}>
            <span className="history-icon">
              <Icon name="exam" size={18} />
            </span>
            <div>
              <strong>
                {t.correct}/{t.total} to'g'ri
              </strong>
              <p className="muted tiny">
                {formatUzDateTime(t.at)}
              </p>
            </div>
            <span className={`mini-tag ${t.correct / t.total >= 0.6 ? "ok" : "no"}`}>
              {Math.round((t.correct / t.total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
