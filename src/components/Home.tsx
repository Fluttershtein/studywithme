import { useEffect, useState } from "react";
import { getLeaderboard, type LeaderRow } from "../api";
import { quests } from "../data";
import { levelInfo, useStore } from "../store";
import type { Tab } from "../types";
import { Icon } from "./Icons";
import { VideoThumb } from "./VideoThumb";
import { Avatar, Bar, Ring, SectionHead } from "./ui";

export default function Home({ go }: { go: (tab: Tab) => void }) {
  const { state, profile, categories, videos, stats, claimQuest } = useStore();
  const [top, setTop] = useState<LeaderRow[]>([]);
  const lvl = levelInfo(state.xp);
  const course = videos[0];
  const category = categories.find((c) => c.id === course?.category_id);
  const done = state.lessonsDone.length;
  const pct = videos.length ? Math.round((done / videos.length) * 100) : 0;
  const dailyGoal = 3;
  const todayDone = state.progress.lessons ?? 0;
  const goalPct = Math.min(100, Math.round((todayDone / dailyGoal) * 100));
  const nextVideo = videos.find((v) => !state.lessonsDone.includes(v.id)) ?? course;

  useEffect(() => {
    getLeaderboard("week")
      .then((res) => setTop(res.rows.slice(0, 5)))
      .catch(() => undefined);
  }, []);

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-main">
          <div className="eyebrow">
            {profile?.role === "admin" ? (
              <>
                <span className="live-dot" /> Hozir {stats.online} o'quvchi onlayn · {stats.users} ro'yxatdan o'tgan
              </>
            ) : (
              <>
                <span className="live-dot" /> Xush kelibsiz!
              </>
            )}
          </div>
          <h1>
            Salom, {state.name} <span className="wave">👋</span>
          </h1>
          <p className="hero-sub">
            Bugun 20 daqiqa — ertaga ikki barobar bilim. Seriyang {state.streak} kunga yetdi, uni uzma!
          </p>
          <div className="hero-actions">
            <button className="btn primary" onClick={() => go("lessons")}>
              Darsni davom ettirish <Icon name="arrow-right" size={18} />
            </button>
            <button className="btn ghost" onClick={() => go("community")}>
              <Icon name="users" size={18} /> Jamiyatga qo'shilish
            </button>
          </div>
          <div className="hero-chips">
            <span className="pill">
              <Icon name="flame" size={15} /> {state.streak} kun streak
            </span>
            <span className="pill">
              <Icon name="bolt" size={15} /> {state.xp.toLocaleString("ru")} XP
            </span>
            <span className="pill">
              <Icon name="trophy" size={15} /> {lvl.title} · {lvl.level}-daraja
            </span>
          </div>
        </div>
        <div className="hero-ring">
          <Ring percent={goalPct} size={148} stroke={11}>
            <span className="ring-value">{goalPct}%</span>
            <span className="ring-label">kunlik maqsad</span>
          </Ring>
          <p className="muted center">
            {todayDone}/{dailyGoal} dars yakunlandi
          </p>
        </div>
      </section>

      <section className="stats">
        <Stat icon="bolt" tone="#c6ff4a" label="Umumiy XP" value={state.xp.toLocaleString("ru")} note={`${lvl.level}-daraja`} />
        <Stat icon="flame" tone="#ff8a3d" label="Streak" value={`${state.streak} kun`} note="Har kuni kirib davom ettiring" />
        <Stat icon="coin" tone="#ffd166" label="Tangalar" value={state.coins.toLocaleString("ru")} note="Dars va testlardan yig'iladi" />
        <Stat icon="trophy" tone="#3ddcff" label="Bellashuvlar" value={`${state.wins} g'alaba`} note={`${state.battles} o'yin`} />
      </section>

      <div className="cols">
        <div className="col-main">
          <div className="card course-continue">
            <SectionHead
              title="Davom etayotgan kurs"
              sub="O'zingizga mos joydan davom eting"
              action={
                <button className="link-btn" onClick={() => go("lessons")}>
                  Barchasi <Icon name="arrow-right" size={15} />
                </button>
              }
            />
            {nextVideo ? (
              <div className="continue-body">
                <div
                  className="continue-art"
                  style={{ background: `linear-gradient(135deg, ${category?.color ?? "#7c5cff"}, ${category?.color ?? "#7c5cff"}55)` }}
                >
                  {nextVideo.youtube_id ? (
                    <VideoThumb id={nextVideo.youtube_id} alt={nextVideo.title} />
                  ) : (
                    <span>{category?.icon ?? "📚"}</span>
                  )}
                </div>
                <div className="continue-info">
                  <span className="tag">{category?.name ?? "Dars"}</span>
                  <h3>{nextVideo.title}</h3>
                  <p className="muted">{nextVideo.description || "Video dars"}</p>
                  <div className="progress-row">
                    <Bar value={pct} tone={category?.color} />
                    <span className="mono">{pct}%</span>
                  </div>
                  <p className="muted small">
                    {done}/{videos.length} dars yakunlangan · +{nextVideo.xp} XP
                  </p>
                </div>
                <button className="btn primary sm" onClick={() => go("lessons")}>
                  Davom etish
                </button>
              </div>
            ) : (
              <div className="continue-body">
                <div className="continue-art" style={{ background: "linear-gradient(135deg,#7c5cff,#3ddcff)" }}>
                  <span>🎬</span>
                </div>
                <div className="continue-info">
                  <h3>Hali video darslar yo'q</h3>
                  <p className="muted">
                    Admin paneldan birinchi darsni qo'shing — u darhol barcha o'quvchilarga ko'rinadi.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="quick-grid">
            <QuickTile
              icon="exam"
              color="#7c5cff"
              title="Testlar & imtihonlar"
              text="Vaqtli imtihon topshir, XP yig'"
              badge="3 rejim"
              onClick={() => go("exams")}
            />
            <QuickTile
              icon="bolt"
              color="#c6ff4a"
              title="Mashqlar"
              text="60 soniyalik tez hisob o'yini"
              badge="Mini-o'yin"
              onClick={() => go("practice")}
            />
            <QuickTile
              icon="swords"
              color="#ff5ca8"
              title="Bellashuv"
              text="Real o'quvchilar bilan 1v1"
              badge={`${stats.online} onlayn`}
              onClick={() => go("battle")}
            />
            <QuickTile
              icon="trophy"
              color="#ffb340"
              title="Reyting"
              text="Olmos ligaga ko'tarilish"
              badge={lvl.title}
              onClick={() => go("leaderboard")}
            />
          </div>
        </div>

        <div className="col-side">
          <div className="card">
            <SectionHead
              title="Kunlik vazifalar"
              sub="Bugun bajarib, mukofot ol"
              action={<span className="pill soft">{state.claimed.length}/{quests.length}</span>}
            />
            <div className="quest-list">
              {quests.map((q) => {
                const current = Math.min(q.target, state.progress[q.key] ?? 0);
                const complete = current >= q.target;
                const claimed = state.claimed.includes(q.id);
                return (
                  <div className={`quest ${complete ? "done" : ""}`} key={q.id}>
                    <span className="quest-icon">{q.icon}</span>
                    <div className="quest-body">
                      <p>{q.label}</p>
                      <div className="quest-progress">
                        <Bar value={current} max={q.target} tone={complete ? "#c6ff4a" : undefined} />
                        <span className="mono small">
                          {current}/{q.target}
                        </span>
                      </div>
                    </div>
                    <button
                      className={`btn tiny ${complete && !claimed ? "lime" : "ghost"}`}
                      disabled={!complete || claimed}
                      onClick={() => void claimQuest(q.id)}
                    >
                      {claimed ? <Icon name="check" size={16} /> : `+${q.reward}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card live-card">
            <SectionHead title="Hafta yetakchilari" sub="Real o'quvchilar XP reytingi" />
            <div className="online-list">
              {top.length === 0 && <p className="muted small">Hali ma'lumot yo'q — birinchi XP ni yig'ing.</p>}
              {top.map((p, i) => (
                <div className="online-row" key={p.id}>
                  <span className="mono tiny muted">{i + 1}</span>
                  <Avatar text={p.name.slice(0, 2).toUpperCase()} color={p.color} size={36} />
                  <div className="online-info">
                    <p>{p.name}</p>
                    <span className="muted small">
                      {levelInfo(p.totalXp).level}-daraja · {p.xp.toLocaleString("ru")} XP
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <button className="btn primary block" onClick={() => go("leaderboard")}>
              <Icon name="trophy" size={18} /> To'liq reyting
            </button>
          </div>
        </div>
      </div>

      <div className="card subject-strip">
        <SectionHead title="Kategoriyalar" sub="Ustozlar yuklagan darslar bo'yicha" />
        <div className="subject-strip-list">
          {categories.map((c) => (
            <button key={c.id} className="subject-pill" onClick={() => go("lessons")}>
              <span className="subject-dot" style={{ background: c.color }} />
              {c.icon} {c.name}
            </button>
          ))}
          {categories.length === 0 && <p className="muted small">Hali kategoriya yo'q.</p>}
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon,
  tone,
  label,
  value,
  note,
}: {
  icon: "bolt" | "flame" | "coin" | "trophy";
  tone: string;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="stat card">
      <span className="stat-icon" style={{ color: tone, background: `${tone}1a` }}>
        <Icon name={icon} size={20} />
      </span>
      <div>
        <p className="muted small">{label}</p>
        <p className="stat-value">{value}</p>
        <p className="muted tiny">{note}</p>
      </div>
    </div>
  );
}

function QuickTile({
  icon,
  color,
  title,
  text,
  badge,
  onClick,
}: {
  icon: "exam" | "bolt" | "swords" | "trophy";
  color: string;
  title: string;
  text: string;
  badge: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-tile" onClick={onClick}>
      <span className="quick-icon" style={{ color, background: `${color}18` }}>
        <Icon name={icon} size={22} />
      </span>
      <span className="quick-badge">{badge}</span>
      <h4>{title}</h4>
      <p>{text}</p>
    </button>
  );
}
