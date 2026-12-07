import { useEffect, useState, type FormEvent } from "react";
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

  if (signedOut) {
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
        <form onSubmit={async (event) => { event.preventDefault(); await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }); window.location.reload(); }}>
          <button className="reset-btn" type="submit">
            Boshqa hisob bilan kirish
          </button>
        </form>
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
              <form onSubmit={async (event) => { event.preventDefault(); await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }); window.location.reload(); }}>
                <button className="reset-btn" type="submit" title="Hisobdan chiqish">
                  Chiqish
                </button>
              </form>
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
            <details className="topbar-support">
              <summary><Icon name="help-circle" size={17} /><span>Yordam</span></summary>
              <div className="support-links">
                <a href="tel:+998992700128"><Icon name="phone" size={16} /> <span>+998 99 270 01 28</span></a>
                <a href="https://t.me/atajanovic" target="_blank" rel="noreferrer"><Icon name="send" size={16} /> <span>Telegram: @atajanovic</span></a>
                <a href="https://www.instagram.com/atajanovvv.a7/" target="_blank" rel="noreferrer"><Icon name="instagram" size={16} /> <span>Instagram: @atajanovvv.a7</span></a>
              </div>
            </details>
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
  const initialToken = new URLSearchParams(window.location.search).get("token") || "";
  const [mode, setMode] = useState<"login" | "register" | "verify" | "forgot" | "reset">(initialToken ? "reset" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [ownerSetupToken, setOwnerSetupToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const endpoint = mode === "login" ? "/api/auth/login"
      : mode === "register" ? "/api/auth/register"
      : mode === "verify" ? "/api/auth/verify-email"
      : mode === "forgot" ? "/api/auth/forgot-password"
      : "/api/auth/reset-password";
    const body = mode === "reset"
      ? { token: initialToken, password }
      : mode === "forgot" ? { email }
      : mode === "verify" ? { email, code: verificationCode }
      : { name, email, password, ownerSetupToken };
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(result.error || "Xatolik yuz berdi. Qayta urinib ko'ring.");
        return;
      }
      if (mode === "forgot") {
        setMessage(result.message || "Agar bu email ro'yxatdan o'tgan bo'lsa, tiklash havolasi yuborildi.");
        return;
      }
      if (mode === "register" && result.verificationRequired) {
        setMode("verify");
        setMessage(result.message || "Emailingizga tasdiqlash kodi yuborildi.");
        return;
      }
      if (mode === "reset") {
        window.history.replaceState({}, "", "/");
        setPassword("");
        setMode("login");
        setMessage(result.message || "Parolingiz yangilandi. Endi tizimga kiring.");
        return;
      }
      window.location.reload();
    } catch {
      setMessage("Server bilan bog'lanib bo'lmadi. Internetni tekshiring.");
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "login" ? "Hisobingizga kiring"
    : mode === "register" ? "Yangi hisob yarating"
    : mode === "verify" ? "Emailni tasdiqlang"
    : mode === "forgot" ? "Parolni tiklash" : "Yangi parol o'rnating";

  return (
    <div className="auth-screen">
      <div className="auth-shell">
        <section className="auth-intro">
          <div className="brand big"><span className="brand-text">Study<em>With</em>Me</span></div>
          <span className="auth-kicker"><span className="live-dot" /> Haqiqiy o'quvchilar · real vaqt</span>
          <h1>Birga o'qiymiz,<br />birga g'olib bo'lamiz</h1>
          <p className="auth-sub">Video darslar, jonli chat, 1v1 bellashuv va XP reytingi — hammasi bitta hisobda saqlanadi.</p>
          <ul className="auth-list">
            <li><span className="auth-ico"><Icon name="play" size={18} /></span><div><strong>Video darslar va kategoriyalar</strong><p>Har bir darsni o'rganing va XP yig'ing.</p></div></li>
            <li><span className="auth-ico"><Icon name="chat" size={18} /></span><div><strong>Jonli umumiy chat</strong><p>Boshqa o'quvchilar bilan fikr almashing.</p></div></li>
            <li><span className="auth-ico"><Icon name="swords" size={18} /></span><div><strong>Haqiqiy raqib bilan 1v1</strong><p>Bellashing va mukofotlar yuting.</p></div></li>
            <li><span className="auth-ico"><Icon name="trophy" size={18} /></span><div><strong>Umumiy XP reytingi</strong><p>O'z natijalaringizni kuzatib boring.</p></div></li>
          </ul>
        </section>
        <section className="auth-card">
          <span className="auth-card-kicker">STUDYWITHME HISOBI</span>
          <h2>{title}</h2>
          <p className="muted small">{mode === "forgot" ? "Hisobingizga ulangan email manzilini kiriting." : mode === "reset" ? "Yangi parolingiz kamida 8 ta belgidan iborat bo'lsin." : mode === "verify" ? "Emailingizga yuborilgan 6 xonali kodni kiriting. Kod 10 daqiqa amal qiladi." : "Email va parolingiz orqali xavfsiz kirish."}</p>
          {(mode === "login" || mode === "register") && <div className="auth-providers">
            <button type="button" className={mode === "login" ? "btn primary" : "btn"} onClick={() => { setMode("login"); setMessage(""); }}>Kirish</button>
            <button type="button" className={mode === "register" ? "btn primary" : "btn"} onClick={() => { setMode("register"); setMessage(""); }}>Ro'yxatdan o'tish</button>
          </div>}
          <form onSubmit={submit} className="auth-form">
            {mode === "register" && <label className="auth-field">Ismingiz<input autoComplete="name" required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ismingiz" /></label>}
            {mode !== "reset" && <label className="auth-field">Email<input type="email" autoComplete="email" required maxLength={254} readOnly={mode === "verify"} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></label>}
            {mode === "verify" && <label className="auth-field">Tasdiqlash kodi<input inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" /></label>}
            {mode === "register" && email.trim().toLowerCase() === "anasbekotajonov129@gmail.com" && <label className="auth-field">Sayt egasining tiklash kaliti<input type="password" autoComplete="off" value={ownerSetupToken} onChange={(e) => setOwnerSetupToken(e.target.value)} placeholder="Cloudflare secret qiymati" /></label>}
            {(mode === "login" || mode === "register" || mode === "reset") && <label className="auth-field">Parol<div className="auth-password-wrap"><input type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? 1 : 8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === "login" ? "Parolingiz" : "Kamida 8 ta belgi"} /><button type="button" className="auth-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Parolni yashirish" : "Parolni ko'rsatish"} title={showPassword ? "Parolni yashirish" : "Parolni ko'rsatish"}><Icon name={showPassword ? "eye-off" : "eye"} size={18} /></button></div></label>}
            {message && <p className={mode === "forgot" && !message.startsWith("Xatolik") ? "auth-foot" : "auth-error"} role="alert">{message}</p>}
            <button className="btn primary block big-btn" type="submit" disabled={busy}>{busy ? "Kuting..." : mode === "login" ? "Kirish" : mode === "register" ? "Emailga kod yuborish" : mode === "verify" ? "Emailni tasdiqlash" : mode === "forgot" ? "Tiklash havolasini yuborish" : "Parolni yangilash"}</button>
          </form>
          {mode === "login" && <button type="button" className="btn block" onClick={() => { setMode("forgot"); setMessage(""); }}>Parol esdan chiqdimi?</button>}
          {(mode === "forgot" || mode === "reset" || mode === "verify") && <button type="button" className="btn block" onClick={() => { window.history.replaceState({}, "", "/"); setMode(mode === "verify" ? "register" : "login"); setMessage(""); setPassword(""); setVerificationCode(""); }}>{mode === "verify" ? "Ro'yxatdan o'tishga qaytish" : "Kirish sahifasiga qaytish"}</button>}
          <ul className="auth-perks">
            <li><Icon name="check" size={15} /> Progress, XP va darslaringiz hisobingizda saqlanadi</li>
            <li><Icon name="lock" size={15} /> Parolning faqat himoyalangan xesh qiymati saqlanadi</li>
            <li><Icon name="lock" size={15} /> Yangi hisoblar admin huquqiga ega bo'lmaydi</li>
          </ul>
          <p className="auth-foot">Parol kamida 8 ta belgidan iborat bo'lishi kerak.</p>
          <details className="auth-support">
            <summary><Icon name="help-circle" size={17} /><span>Yordam va qo'llab-quvvatlash</span></summary>
            <div className="support-links">
              <a href="tel:+998992700128"><Icon name="phone" size={16} /> <span>+998 99 270 01 28</span></a>
              <a href="https://t.me/atajanovic" target="_blank" rel="noreferrer"><Icon name="send" size={16} /> <span>Telegram: @atajanovic</span></a>
              <a href="https://www.instagram.com/atajanovvv.a7/" target="_blank" rel="noreferrer"><Icon name="instagram" size={16} /> <span>Instagram: @atajanovvv.a7</span></a>
            </div>
          </details>
        </section>
      </div>
      
      <div className="auth-glow one" /><div className="auth-glow two" />
    </div>
  );
}