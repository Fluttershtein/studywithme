import { useCallback, useEffect, useRef, useState } from "react";
import {
  answerBattle,
  getBattleState,
  getOnlinePlayers,
  joinBattle,
  leaveBattle,
  type BattlePlayer,
  type BattleState,
} from "../api";
import { subjectName } from "../data";
import { levelInfo, useStore } from "../store";
import { Icon } from "./Icons";
import { Avatar, Bar, SectionHead } from "./ui";

type Phase = "lobby" | "searching" | "play" | "result";

export default function Battle() {
  const { state, profile, notify, refreshProfile } = useStore();
  const [phase, setPhase] = useState<Phase>("lobby");
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [players, setPlayers] = useState<BattlePlayer[]>([]);
  const [left, setLeft] = useState(12);
  const [picked, setPicked] = useState<number | null>(null);
  const [searchMsg, setSearchMsg] = useState("Raqib qidirilmoqda...");
  const searchingRef = useRef(false);

  const loadPlayers = useCallback(() => {
    getOnlinePlayers()
      .then((r) => setPlayers(r.players))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadPlayers();
    const t = window.setInterval(loadPlayers, 15000);
    return () => window.clearInterval(t);
  }, [loadPlayers]);

  const startSearch = useCallback(async () => {
    setPhase("searching");
    setSearchMsg("Raqib qidirilmoqda...");
    searchingRef.current = true;
    const attempt = async () => {
      try {
        const res = await joinBattle();
        if (!searchingRef.current) return;
        if (res.status === "matched" && res.battleId) {
          searchingRef.current = false;
          const st = await getBattleState(res.battleId);
          setBattle(st);
          setPicked(null);
          setPhase("play");
          notify("Raqib topildi! Bellashuv boshlandi", "⚔️");
          return;
        }
      } catch (err) {
        notify((err as Error).message, "⚠️");
      }
      if (searchingRef.current) window.setTimeout(attempt, 2000);
    };
    attempt();
  }, [notify]);

  useEffect(() => {
    if (phase !== "searching") return;
    return () => {
      searchingRef.current = false;
      leaveBattle().catch(() => undefined);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "play" || !battle) return;
    let alive = true;
    const poll = async () => {
      try {
        const st = await getBattleState(battle.id);
        if (!alive) return;
        setBattle(st);
        if (st.finished) {
          setPhase("result");
          refreshProfile();
        }
      } catch {
        /* keep last state */
      }
    };
    const t = window.setInterval(poll, 700);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [phase, battle?.id, refreshProfile]);

  useEffect(() => {
    if (phase !== "play" || !battle) return;
    const tick = () => setLeft(Math.max(0, (battle.deadline - Date.now()) / 1000));
    tick();
    const t = window.setInterval(tick, 100);
    return () => window.clearInterval(t);
  }, [phase, battle?.deadline, battle?.index]);

  useEffect(() => {
    setPicked(null);
  }, [battle?.index]);

  const choose = async (choice: number) => {
    if (!battle || picked !== null) return;
    setPicked(choice);
    try {
      const st = await answerBattle(battle.id, battle.index, choice);
      setBattle(st);
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  if (phase === "play" && battle?.question) {
    const opp = battle.scores.a.id === battle.me ? battle.scores.b : battle.scores.a;
    const mine = battle.scores.a.id === battle.me ? battle.scores.a : battle.scores.b;
    return (
      <div className="page">
        <div className="battle-stage card">
          <div className="duel-hud">
            <div className="duel-player">
              <Avatar text={state.name.slice(0, 2).toUpperCase()} color={profile?.color ?? "#7c5cff"} size={54} picture={profile?.picture} />
              <div>
                <strong>{state.name} (siz)</strong>
                <span className="muted tiny">{levelInfo(state.xp).level}-daraja</span>
              </div>
            </div>
            <div className="duel-center">
              <span className="mono duel-vs">
                {mine.score} <span>:</span> {opp.score}
              </span>
              <span className="muted tiny">
                Savol {battle.index + 1}/{battle.total}
              </span>
            </div>
            <div className="duel-player right">
              <div>
                <strong>{opp.user?.name ?? "Raqib"}</strong>
                <span className="muted tiny">{opp.user ? `${levelInfo(opp.user.xp).level}-daraja` : "onlayn"}</span>
              </div>
              <Avatar text={(opp.user?.name ?? "??").slice(0, 2).toUpperCase()} color={opp.user?.color ?? "#ff5ca8"} size={54} picture={opp.user?.picture} />
            </div>
          </div>

          <div className="duel-timer big">
            <div className="timer-bar">
              <span style={{ width: `${Math.min(100, (left / 12) * 100)}%` }} />
            </div>
            <span className="mono">{left.toFixed(1)}s</span>
          </div>

          <div className="duel-question">
            <span className="pill soft">{subjectName(battle.question.subject)}</span>
            <h2>{battle.question.q}</h2>
          </div>

          <div className="options">
            {battle.question.options.map((opt, i) => (
              <button
                key={i}
                className={`option ${picked === i ? "selected" : ""}`}
                onClick={() => void choose(i)}
                disabled={picked !== null}
              >
                <span className="opt-letter">{"ABCD"[i]}</span>
                <span>{opt}</span>
                {picked === i && <span className="duel-flag me">siz</span>}
              </button>
            ))}
          </div>
          <p className="muted small center">
            Ikkala o'yinchi bir xil savolni ko'radi. Javobingiz serverda tekshiriladi.
          </p>
        </div>
      </div>
    );
  }

  if (phase === "result" && battle) {
    const mine = battle.scores.a.id === battle.me ? battle.scores.a : battle.scores.b;
    const opp = battle.scores.a.id === battle.me ? battle.scores.b : battle.scores.a;
    const win = mine.score > opp.score;
    const draw = mine.score === opp.score;
    return (
      <div className="page">
        <div className={`battle-result card ${win ? "win" : draw ? "" : "lose"}`}>
          <span className="big-emoji">{win ? "🏆" : draw ? "🤝" : "😤"}</span>
          <h1>{win ? "G'alaba!" : draw ? "Durang" : "Bu safar bo'lmadi"}</h1>
          <p className="muted">
            {state.name} {mine.score} : {opp.score} {opp.user?.name ?? "Raqib"}
          </p>
          <div className="row gap center">
            <span className="pill">+{win ? 120 : draw ? 60 : 30} XP</span>
            <span className="pill">+{win ? 40 : draw ? 20 : 10} tanga</span>
          </div>
          <div className="row gap">
            <button className="btn primary" onClick={() => void startSearch()}>
              Yana o'ynash <Icon name="swords" size={16} />
            </button>
            <button className="btn ghost" onClick={() => setPhase("lobby")}>
              Lobbiga qaytish
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Bellashuv</h1>
          <p className="muted">Haqiqiy o'quvchilar bilan 1v1 — savollar va natijalar serverda hisoblanadi</p>
        </div>
        <div className="exam-summary">
          <span className="pill">
            <Icon name="trophy" size={15} /> {state.wins} g'alaba
          </span>
          <span className="pill">
            <Icon name="swords" size={15} /> {state.battles} o'yin
          </span>
        </div>
      </div>

      {phase === "searching" ? (
        <div className="card search-duel">
          <div className="spinner" />
          <h2>{searchMsg}</h2>
          <p className="muted">
            Navbatdagi boshqa o'quvchi topilishi bilan bellashuv avtomatik boshlanadi. Ikkita oyna ochib
            sinab ko'rishingiz mumkin.
          </p>
          <button
            className="btn ghost"
            onClick={() => {
              searchingRef.current = false;
              leaveBattle().catch(() => undefined);
              setPhase("lobby");
            }}
          >
            Bekor qilish
          </button>
        </div>
      ) : (
        <div className="battle-lobby">
          <div className="card">
            <SectionHead title="Tezkor bellashuv" sub="Server sizga real raqib topadi" />
            <div className="quick-duel">
              <div className="quick-duel-icon">⚔️</div>
              <div>
                <h3>5 savol · 12 soniya</h3>
                <p className="muted small">
                  Bir xil savollar, adolatli natija. G'alaba: +120 XP va +40 tanga.
                </p>
              </div>
              <button className="btn primary" onClick={() => void startSearch()}>
                Raqib izlash
              </button>
            </div>

            <SectionHead title="Hozir onlayn" sub="Navbatda kutayotgan yoki saytdagi o'quvchilar" />
            <div className="battle-opponents">
              {players.length === 0 && (
                <p className="muted small">
                  Hozircha boshqa o'quvchi onlayn emas. Ikkinchi brauzerda saytni ochib, ikkala oynada
                  «Raqib izlash»ni bosing.
                </p>
              )}
              {players.map((p) => (
                <div className="opponent" key={p.id}>
                  <Avatar text={p.name.slice(0, 2).toUpperCase()} color={p.color} size={44} picture={p.picture} />
                  <div className="online-info">
                    <p>{p.name}</p>
                    <span className="muted tiny">
                      {levelInfo(p.xp).level}-daraja · 🔥 {p.streak}
                    </span>
                    <Bar value={p.xp % 1000} max={1000} tone={p.color} />
                  </div>
                  <span className="pill soft">onlayn</span>
                </div>
              ))}
            </div>
          </div>

          <aside className="battle-side">
            <div className="card">
              <h3>Sizning statistikangiz</h3>
              <div className="stat-rows">
                <div className="stat-row">
                  <span className="muted small">G'alaba</span>
                  <strong className="mono">{state.wins}</strong>
                </div>
                <div className="stat-row">
                  <span className="muted small">O'yinlar</span>
                  <strong className="mono">{state.battles}</strong>
                </div>
                <div className="stat-row">
                  <span className="muted small">G'alaba foizi</span>
                  <strong className="mono">
                    {state.battles ? Math.round((state.wins / state.battles) * 100) : 0}%
                  </strong>
                </div>
              </div>
            </div>
            <div className="card rules">
              <h3>Qoidalar</h3>
              <ul>
                <li>5 ta savol, har biriga 12 soniya</li>
                <li>To'g'ri javob = 1 ball</li>
                <li>Savollar ikkala o'yinchiga bir xil</li>
                <li>G'alaba: +120 XP, +40 tanga</li>
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
