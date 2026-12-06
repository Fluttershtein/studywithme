import { useEffect, useState } from "react";
import { getLeaderboard, type LeaderRow } from "../api";
import { levelInfo, useStore } from "../store";
import { Icon } from "./Icons";
import { Avatar } from "./ui";

type Period = "week" | "month" | "all";

const periods: { id: Period; label: string }[] = [
  { id: "week", label: "Haftalik" },
  { id: "month", label: "Oylik" },
  { id: "all", label: "Umumiy" },
];

const leagues = [
  { name: "Olmos", icon: "💎", min: 10000, color: "#3ddcff" },
  { name: "Oltin", icon: "🥇", min: 6000, color: "#ffd166" },
  { name: "Kumush", icon: "🥈", min: 3000, color: "#c9d1e0" },
  { name: "Bronza", icon: "🥉", min: 0, color: "#d08b52" },
];

const leagueOf = (xp: number) => leagues.find((l) => xp >= l.min) ?? leagues[leagues.length - 1];

export default function Leaderboard() {
  const { profile, state } = useStore();
  const [period, setPeriod] = useState<Period>("week");
  const [rows, setRows] = useState<LeaderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getLeaderboard(period)
      .then((res) => alive && setRows(res.rows))
      .catch(() => undefined)
      .finally(() => alive && setLoading(false));
    const t = window.setInterval(() => {
      getLeaderboard(period)
        .then((res) => alive && setRows(res.rows))
        .catch(() => undefined);
    }, 20000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [period]);

  const myRank = rows.findIndex((r) => r.id === profile?.id) + 1;
  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);
  const myLeague = leagueOf(state.xp);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Reyting</h1>
          <p className="muted">Haqiqiy o'quvchilar XP bo'yicha — har bir dars, test va g'alaba hisoblanadi</p>
        </div>
        <div className="segmented small">
          {periods.map((p) => (
            <button key={p.id} className={period === p.id ? "active" : ""} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {podium.length > 0 && (
        <div className="podium">
          {[1, 0, 2].map((pos) => {
            const p = podium[pos];
            if (!p) return null;
            const mine = p.id === profile?.id;
            return (
              <div className={`podium-item place-${pos + 1} ${mine ? "me" : ""}`} key={p.id}>
                {pos === 0 && <span className="crown">👑</span>}
                <Avatar text={p.name.slice(0, 2).toUpperCase()} color={p.color} size={pos === 0 ? 74 : 58} picture={p.picture} />
                <strong>{mine ? `${p.name} (siz)` : p.name}</strong>
                <span className="mono podium-xp">{p.xp.toLocaleString("ru")} XP</span>
                <span className="podium-rank">{pos + 1}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="lb card">
        <div className="lb-head">
          <span>#</span>
          <span>O'quvchi</span>
          <span>Liga</span>
          <span>Streak</span>
          <span className="right">{period === "all" ? "Umumiy XP" : "Davr XP"}</span>
        </div>
        {loading && rows.length === 0 && <p className="muted small center mt">Yuklanmoqda...</p>}
        {!loading && rows.length === 0 && (
          <p className="muted small center mt">Hali reyting yo'q — birinchi bo'lib XP yig'ing!</p>
        )}
        {rest.map((r, i) => {
          const mine = r.id === profile?.id;
          const league = leagueOf(r.totalXp);
          return (
            <div className={`lb-row ${mine ? "me" : ""}`} key={r.id}>
              <span className="lb-rank mono">{i + 4}</span>
              <span className="lb-user">
                <Avatar text={r.name.slice(0, 2).toUpperCase()} color={r.color} size={34} picture={r.picture} />
                <span>
                  <strong>{mine ? `${r.name} (siz)` : r.name}</strong>
                  <span className="muted tiny block">{levelInfo(r.totalXp).level}-daraja</span>
                </span>
              </span>
              <span className="lb-league">
                {league.icon} {league.name}
              </span>
              <span className="mono small">🔥 {r.streak}</span>
              <span className="mono right">{r.xp.toLocaleString("ru")}</span>
            </div>
          );
        })}
      </div>

      <div className="league-cards">
        {leagues.map((l) => {
          const active = l.name === myLeague.name;
          const need = Math.max(0, l.min - state.xp);
          return (
            <div className={`card league ${active ? "active" : ""}`} key={l.name}>
              <span className="league-icon">{l.icon}</span>
              <div>
                <strong>{l.name} liga</strong>
                <p className="muted tiny">
                  {l.min.toLocaleString("ru")}+ XP
                  {active
                    ? ` · siz shu ligada${myRank > 0 ? ` · #${myRank}` : ""}`
                    : need > 0
                    ? ` · ${need.toLocaleString("ru")} XP kerak`
                    : ""}
                </p>
              </div>
              {active && (
                <span className="pill soft" style={{ color: l.color }}>
                  <Icon name="check" size={14} /> Sizning
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
