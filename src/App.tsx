import { useEffect, useState } from "react";
import { levelInfo, useStore } from "./store";
import type { Tab } from "./types";
import Admin from "./components/Admin";
import Battle from "./components/Battle";
import Community from "./components/Community";
import Exams from "./components/Exams";
import Home from "./components/Home";
import { Icon, type IconName } from "./components/Icons";
import Leaderboard from "./components/Leaderboard";
import Lessons from "./components/Lessons";
import Practice from "./components/Practice";
import Profile from "./components/Profile";
import { Avatar } from "./components/ui";
import { formatUzDateFull } from "./format";

const NAV: { id: Tab; label: string; icon: IconName; badge?: string }[] = [
  { id: "home", label: "Bosh sahifa", icon: "home" },
  { id: "lessons", label: "Darslar", icon: "play" },
  { id: "exams", label: "Testlar", icon: "exam" },
  { id: "practice", label: "Mashqlar", icon: "bolt" },
  { id: "battle", label: "Bellashuv", icon: "swords" },
  { id: "community", label: "Jamiyat", icon: "chat" },
  { id: "leaderboard", label: "Reyting", icon: "trophy" },
  { id: "profile", label: "Profil", icon: "user" },
];

export default function App() {
  const previewMode = import.meta.env.MODE === "preview";
  const { state, toasts, loading, signedOut, loadError, profile, stats, refreshProfile } = useStore();
  const [tab, setTab] = useState<Tab>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const lvl = levelInfo(state.xp);
  const nav = profile?.role === "admin" ? [...NAV, { id: "admin" as Tab, label: "Admin panel", icon: "lock" as IconName }] : NAV;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.querySelector(".content")?.scrollTo({ top: 0 });
    setMenuOpen(false);
  }, [tab]);

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="brand big">
          <span className="brand-text">
            Study<em>With</em>Me
          </span>
        </div>
        <div className="spinner" />
        <p className="muted">Serverga ulanmoqda...</p>
      </div>
    );
  }

  if (signedOut && !previewMode) {
    return <AuthScreen />;
  }

  if (loadError && !profile) {
    return (
      <div className="boot-screen">
        <div className="brand big">
          <span className="brand-text">
            Study<em>With</em>Me
          </span>
        </div>
        <p className="load-error-title">Hisobingiz ma'lumotlari yuklanmadi</p>
        <p className="muted small load-error-text">{loadError}</p>
        <button className="btn primary" onClick={() => void refreshProfile()}>
          <Icon name="bolt" size={16} /> Qayta urinish
        </button>
        {!previewMode && <form action="/auth/freebuff/signout" method="post">
          <button className="reset-btn" type="submit">
            Boshqa hisob bilan kirish
          </button>
        </form>}
      </div>
    );
  }

  const go = (t: Tab) => setTab(t);

  return (
    <div className="app">
      {menuOpen && <div className="sidebar-overlay" onClick={() => setMenuOpen(false)} />}

      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-text">
            Study<em>With</em>Me
          </span>
        </div>

        <nav className="nav">
          {nav.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${tab === item.id ? "active" : ""}`}
              onClick={() => go(item.id)}
            >
              <span className="nav-icon">
                <Icon name={item.icon} size={19} />
              </span>
              <span className="nav-label">{item.label}</span>
              {item.badge && <span className="nav-badge">{item.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-card">
            <div className="row between">
              <span className="muted tiny">KUNLIK STREAK</span>
              <span className="mono small">🔥 {state.streak}</span>
            </div>
            <div className="profile" onClick={() => go("profile")} role="button" tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && go("profile")} title="Profilni ochish">
              <Avatar text={state.name.slice(0, 2).toUpperCase()} color={profile?.color ?? "#7c5cff"} size={42} picture={profile?.picture} />
              <div className="profile-info">
                <strong>{state.name}</strong>
                <span className="muted tiny">
                  {lvl.title} · {lvl.level}-daraja
                </span>
              </div>
            </div>
            <div className="lvl-bar">
              <span style={{ width: `${lvl.percent}%` }} />
            </div>
            <div className="row between">
              <span className="muted tiny">
                {lvl.into}/{lvl.need} XP
              </span>
              {!previewMode && <form action="/auth/freebuff/signout" method="post">
                <button className="reset-btn" type="submit" title="Hisobdan chiqish">
                  Chiqish
                </button>
              </form>}
            </div>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setMenuOpen((v) => !v)} aria-label="Menyu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <div className="topbar-left">
            <span className="muted small">
              {formatUzDateFull(new Date())}
            </span>
            <span className="pill soft tiny-pill">
              <span className="live-dot" /> {stats.online} onlayn
            </span>
          </div>
          <div className="topbar-right">
            <span className="mini-pill streak">
              <Icon name="flame" size={15} /> {state.streak}
            </span>
            <span className="mini-pill coins">
              <Icon name="coin" size={15} /> {state.coins}
            </span>
            <span className="mini-pill xp">
              <Icon name="bolt" size={15} /> {state.xp.toLocaleString("ru")} XP
            </span>
            <button className="top-avatar" onClick={() => go("profile")} title="Profilni ochish" aria-label="Profil">
              <Avatar text={state.name.slice(0, 2).toUpperCase()} color={profile?.color ?? "#7c5cff"} size={36} picture={profile?.picture} />
            </button>
          </div>
        </header>

        <main className="content">
          {tab === "home" && <Home go={go} />}
          {tab === "lessons" && <Lessons />}
          {tab === "exams" && <Exams />}
          {tab === "practice" && <Practice />}
          {tab === "battle" && <Battle />}
          {tab === "community" && <Community />}
          {tab === "leaderboard" && <Leaderboard />}
          {tab === "profile" && <Profile />}
          {tab === "admin" && profile?.role === "admin" && <Admin />}
        </main>
      </div>

      <nav className="mobile-nav">
        {NAV.slice(0, 5).map((item) => (
          <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => go(item.id)}>
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </button>
        ))}
        <button className={["community", "leaderboard", "profile", "admin"].includes(tab) ? "active" : ""} onClick={() => setMenuOpen(true)}>
          <Icon name="sparkles" size={20} />
          <span>Ko'proq</span>
        </button>
      </nav>

      <div className="toasts">
        {toasts.map((t) => (
          <div className="toast" key={t.id}>
            <span className="toast-icon">{t.icon}</span>
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AuthScreen() {
  return (
    <div className="auth-screen">
      <div className="auth-shell">
        <section className="auth-intro">
          <div className="brand big">
            <span className="brand-text">
              Study<em>With</em>Me
            </span>
          </div>

          <span className="auth-kicker">
            <span className="live-dot" /> Haqiqiy o'quvchilar · real vaqt
          </span>

          <h1>
            Birga o'qiymiz,
            <br />
            birga g'olib bo'lamiz
          </h1>
          <p className="auth-sub">
            Ustozlar yuklagan video darslar, real o'quvchilar bilan jonli chat, 1v1 bellashuv va haqiqiy XP
            reytingi — hammasi bitta hisobda saqlanadi.
          </p>

          <ul className="auth-list">
            <li>
              <span className="auth-ico">
                <Icon name="play" size={18} />
              </span>
              <div>
                <strong>Video darslar va kategoriyalar</strong>
                <p>Har bir dars qopqoq rasmi bilan. XP faqat videoni oxirigacha ko'rgandan keyin beriladi.</p>
              </div>
            </li>
            <li>
              <span className="auth-ico">
                <Icon name="chat" size={18} />
              </span>
              <div>
                <strong>Jonli umumiy chat</strong>
                <p>Savol bering, javob oling — xabarlar real vaqtda hamma ekranida ko'rinadi.</p>
              </div>
            </li>
            <li>
              <span className="auth-ico">
                <Icon name="swords" size={18} />
              </span>
              <div>
                <strong>Haqiqiy raqib bilan 1v1</strong>
                <p>Onlayn o'quvchi bilan bellashing, g'alaba uchun XP va tanga yig'ing.</p>
              </div>
            </li>
            <li>
              <span className="auth-ico">
                <Icon name="trophy" size={18} />
              </span>
              <div>
                <strong>Umumiy XP reytingi</strong>
                <p>Barcha o'quvchilar orasidagi o'rningiz va darajangiz doim yangilanadi.</p>
              </div>
            </li>
          </ul>
        </section>

        <section className="auth-card">
          <span className="auth-card-kicker">HISOB YARATISH / KIRISH</span>
          <h2>Hisobingizga kiring</h2>
          <p className="muted small">
            Ro'yxatdan o'tish bepul va haqiqiy: Google, GitHub yoki Apple akkaunti bilan bir tugmada davom
            eting. Alohida parol o'ylab topish shart emas.
          </p>

          <a
            className="btn primary block big-btn"
            href="/auth/freebuff/signin?returnTo=/"
            {...(typeof window !== "undefined" && window.self !== window.top
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
          >
            <Icon name="user" size={18} /> Ro'yxatdan o'tish / Kirish
            <Icon name="arrow-right" size={18} />
          </a>

          <div className="auth-providers">
            <span>Google</span>
            <span>GitHub</span>
            <span>Apple</span>
          </div>

          <ul className="auth-perks">
            <li>
              <Icon name="check" size={15} /> Progress, XP va kunlik seriya hisobingizda saqlanadi
            </li>
            <li>
              <Icon name="check" size={15} /> Akkaunt tasdiqlangan pochta orqali himoyalangan
            </li>
            <li>
              <Icon name="lock" size={15} /> Admin panel faqat sayt egasi hisobiga ochiq
            </li>
          </ul>
          <p className="auth-foot">Kirish xavfsiz OAuth orqali amalga oshiriladi.</p>
        </section>
      </div>
      <div className="auth-glow one" />
      <div className="auth-glow two" />
    </div>
  );
}
