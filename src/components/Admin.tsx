import { useCallback, useEffect, useState } from "react";
import {
  adminCreateCategory,
  adminCreateVideo,
  adminDeleteCategory,
  adminDeleteMessage,
  adminCreateBattleQuestion,
  adminCreateTest,
  adminDeleteBattleQuestion,
  adminDeleteTest,
  adminDeleteVideo,
  adminGetBattleQuestions,
  adminGetTests,
  adminOverview,
  adminUpdateCategory,
  adminUpdateVideo,
  type AdminMessage,
  type AdminOverview,
  type Category,
  type Profile,
  type Video,
  type VideoInput,
  youtubeId,
} from "../api";
import { formatUzDate, formatUzDateTime } from "../format";
import { useStore } from "../store";
import { Icon } from "./Icons";
import { VideoThumb } from "./VideoThumb";
import { Avatar, SectionHead } from "./ui";

type Tab = "videos" | "categories" | "tests" | "battle" | "users" | "messages";

const COLORS = ["#7c5cff", "#3ddcff", "#c6ff4a", "#ff5ca8", "#ffb340", "#4ade80", "#a78bfa", "#f472b6"];

const emptyVideo = (categoryId: string): VideoInput => ({
  category_id: categoryId,
  title: "",
  description: "",
  youtube_id: "",
  minutes: 12,
  xp: 60,
});

export default function Admin() {
  const { notify, refreshCatalog, refreshProfile } = useStore();
  const [tab, setTab] = useState<Tab>("videos");
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const overview = await adminOverview();
      setData(overview);
    } catch (err) {
      notify((err as Error).message, "⚠️");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const afterChange = async () => {
    await load();
    await refreshCatalog();
    await refreshProfile();
  };

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Admin panel yuklanmoqda...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page">
        <div className="card empty-state">
          <span className="big-emoji">🔒</span>
          <h2>Admin huquqi kerak</h2>
          <p className="muted">Bu bo'lim faqat sayt egasining hisobi uchun ochiq.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Admin panel</h1>
          <p className="muted">Video darslar, kategoriyalar va o'quvchilarni boshqarish</p>
        </div>
        <div className="segmented small">
          {(
            [
              ["videos", "Videolar"],
              ["categories", "Kategoriyalar"],
              ["tests", "Testlar"],
              ["battle", "Bellashuv savollari"],
              ["users", "O'quvchilar"],
              ["messages", "Chat"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="stats admin-stats">
        <div className="stat card">
          <span className="stat-icon" style={{ color: "#c6ff4a", background: "#c6ff4a1a" }}>
            <Icon name="play" size={20} />
          </span>
          <div>
            <p className="muted small">Videolar</p>
            <p className="stat-value">{data.videos.length}</p>
          </div>
        </div>
        <div className="stat card">
          <span className="stat-icon" style={{ color: "#3ddcff", background: "#3ddcff1a" }}>
            <Icon name="book" size={20} />
          </span>
          <div>
            <p className="muted small">Kategoriyalar</p>
            <p className="stat-value">{data.categories.length}</p>
          </div>
        </div>
        <div className="stat card">
          <span className="stat-icon" style={{ color: "#ffb340", background: "#ffb3401a" }}>
            <Icon name="users" size={20} />
          </span>
          <div>
            <p className="muted small">O'quvchilar</p>
            <p className="stat-value">{data.users.length}</p>
          </div>
        </div>
        <div className="stat card">
          <span className="stat-icon" style={{ color: "#ff5ca8", background: "#ff5ca81a" }}>
            <Icon name="chat" size={20} />
          </span>
          <div>
            <p className="muted small">Xabarlar</p>
            <p className="stat-value">{data.totalMessages}</p>
          </div>
        </div>
      </div>

      {tab === "videos" && (
        <VideosTab data={data} onChanged={afterChange} notify={notify} />
      )}
      {tab === "categories" && (
        <CategoriesTab categories={data.categories} onChanged={afterChange} notify={notify} />
      )}
      {tab === "tests" && <TestsTab onChanged={afterChange} notify={notify} />}
      {tab === "battle" && <BattleQuestionsTab notify={notify} />}
      {tab === "users" && <UsersTab users={data.users} />}
      {tab === "messages" && (
        <MessagesTab messages={data.recentMessages} onChanged={afterChange} notify={notify} />
      )}
    </div>
  );
}

function VideosTab({
  data,
  onChanged,
  notify,
}: {
  data: AdminOverview;
  onChanged: () => Promise<void>;
  notify: (text: string, icon?: string) => void;
}) {
  const [form, setForm] = useState<VideoInput>(() => emptyVideo(data.categories[0]?.id ?? "mat"));
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setEditing(null);
    setForm(emptyVideo(data.categories[0]?.id ?? "mat"));
  };

  const submit = async () => {
    if (!form.title.trim()) {
      notify("Dars nomini kiriting", "⚠️");
      return;
    }
    if (!data.categories.length) {
      notify("Avval kategoriya yarating", "⚠️");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await adminUpdateVideo(editing, form);
        notify("Video yangilandi", "✅");
      } else {
        await adminCreateVideo(form);
        notify("Yangi video qo'shildi — hamma ko'radi", "🎬");
      }
      reset();
      await onChanged();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    } finally {
      setBusy(false);
    }
  };

  const edit = (v: Video) => {
    setEditing(v.id);
    setForm({
      category_id: v.category_id,
      title: v.title,
      description: v.description,
      youtube_id: v.youtube_id,
      minutes: v.minutes,
      xp: v.xp,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (v: Video) => {
    if (!window.confirm(`"${v.title}" darsini o'chirasizmi?`)) return;
    try {
      await adminDeleteVideo(v.id);
      notify("Video o'chirildi", "🗑️");
      await onChanged();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  const categoryName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? id;

  return (
    <div className="admin-grid">
      <div className="card admin-form">
        <SectionHead title={editing ? "Videoni tahrirlash" : "Yangi video dars"} sub="YouTube havolasi yoki ID kiriting" />
        <label className="field">
          <span>Kategoriya</span>
          {data.categories.length === 0 ? (
            <p className="muted small">
              Avval «Kategoriyalar» bo'limida o'zingiz nom berib kategoriya yarating.
            </p>
          ) : (
            <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </select>
          )}
        </label>
        <label className="field">
          <span>Dars nomi</span>
          <input
            value={form.title}
            maxLength={90}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Masalan: Kvadrat tenglamalar"
          />
        </label>
        <label className="field">
          <span>YouTube havolasi / ID</span>
          <input
            value={form.youtube_id}
            onChange={(e) => setForm({ ...form, youtube_id: e.target.value })}
            placeholder="https://youtube.com/watch?v=..."
          />
        </label>
        {youtubeId(form.youtube_id) && (
          <div className="video-preview">
            <VideoThumb id={form.youtube_id} alt="Video qopqog'i" />
            <span className="video-preview-note">Qopqoq rasmi avtomatik olinadi</span>
          </div>
        )}
        <label className="field">
          <span>Tavsif</span>
          <textarea
            value={form.description}
            rows={3}
            maxLength={600}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Dars nima haqida?"
          />
        </label>
        <div className="row gap">
          <label className="field grow">
            <span>Davomiylik (daqiqa)</span>
            <input
              type="number"
              min={1}
              max={600}
              value={form.minutes}
              onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })}
            />
          </label>
          <label className="field grow">
            <span>XP</span>
            <input
              type="number"
              min={10}
              max={500}
              value={form.xp}
              onChange={(e) => setForm({ ...form, xp: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="row gap">
          <button className="btn primary" onClick={() => void submit()} disabled={busy}>
            <Icon name={editing ? "check" : "plus"} size={16} /> {editing ? "Saqlash" : "Qo'shish"}
          </button>
          {editing && (
            <button className="btn ghost" onClick={reset}>
              Bekor qilish
            </button>
          )}
        </div>
      </div>

      <div className="card admin-list">
        <SectionHead title="Barcha videolar" sub={`${data.videos.length} ta dars`} />
        {data.videos.length === 0 && <p className="muted small">Hali video yo'q. Chapdagi formadan qo'shing.</p>}
        <div className="admin-rows">
          {data.videos.map((v) => (
            <div className="admin-row" key={v.id}>
              <span className="admin-thumb">
                {v.youtube_id ? (
                  <VideoThumb id={v.youtube_id} alt={v.title} />
                ) : (
                  data.categories.find((c) => c.id === v.category_id)?.icon ?? "🎬"
                )}
              </span>
              <div className="admin-row-info">
                <strong>{v.title}</strong>
                <span className="muted tiny">
                  {categoryName(v.category_id)} · {v.minutes} daq · +{v.xp} XP ·{" "}
                  {v.youtube_id ? "YouTube" : "video yo'q"}
                </span>
              </div>
              <button className="icon-btn" title="Tahrirlash" onClick={() => edit(v)}>
                <Icon name="pencil" size={16} />
              </button>
              <button className="icon-btn danger" title="O'chirish" onClick={() => void remove(v)}>
                <Icon name="x" size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CategoriesTab({
  categories,
  onChanged,
  notify,
}: {
  categories: Category[];
  onChanged: () => Promise<void>;
  notify: (text: string, icon?: string) => void;
}) {
  const [form, setForm] = useState({ name: "", icon: "📚", color: COLORS[0] });
  const [editing, setEditing] = useState<string | null>(null);

  const submit = async () => {
    if (!form.name.trim()) {
      notify("Kategoriya nomini kiriting", "⚠️");
      return;
    }
    try {
      if (editing) {
        await adminUpdateCategory(editing, form);
        notify("Kategoriya yangilandi", "✅");
      } else {
        await adminCreateCategory(form);
        notify("Kategoriya qo'shildi", "📚");
      }
      setForm({ name: "", icon: "📚", color: COLORS[0] });
      setEditing(null);
      await onChanged();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  const remove = async (c: Category) => {
    if (!window.confirm(`"${c.name}" kategoriyasini o'chirasizmi?`)) return;
    try {
      await adminDeleteCategory(c.id);
      notify("Kategoriya o'chirildi", "🗑️");
      await onChanged();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  return (
    <div className="admin-grid">
      <div className="card admin-form">
        <SectionHead
          title={editing ? "Kategoriyani tahrirlash" : "Yangi kategoriya"}
          sub="Nomni o'zingiz yozasiz — tayyor ro'yxat yo'q"
        />
        <label className="field">
          <span>Nom</span>
          <input
            value={form.name}
            maxLength={40}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Masalan: Ingliz tili, Matematika..."
          />
        </label>
        <label className="field">
          <span>Belgi (emoji)</span>
          <input
            value={form.icon}
            maxLength={4}
            onChange={(e) => setForm({ ...form, icon: e.target.value })}
            placeholder="📐"
          />
        </label>
        <label className="field">
          <span>Rang</span>
          <div className="swatches">
            {COLORS.map((c) => (
              <button
                key={c}
                className={`swatch ${form.color === c ? "active" : ""}`}
                style={{ background: c }}
                onClick={() => setForm({ ...form, color: c })}
                aria-label={c}
              />
            ))}
          </div>
        </label>
        <div className="row gap">
          <button className="btn primary" onClick={() => void submit()}>
            <Icon name={editing ? "check" : "plus"} size={16} /> {editing ? "Saqlash" : "Qo'shish"}
          </button>
          {editing && (
            <button
              className="btn ghost"
              onClick={() => {
                setEditing(null);
                setForm({ name: "", icon: "📚", color: COLORS[0] });
              }}
            >
              Bekor qilish
            </button>
          )}
        </div>
      </div>

      <div className="card admin-list">
        <SectionHead title="Kategoriyalar" sub={`${categories.length} ta`} />
        <div className="admin-rows">
          {categories.map((c) => (
            <div className="admin-row" key={c.id}>
              <span className="admin-thumb" style={{ background: `${c.color}22` }}>
                {c.icon}
              </span>
              <div className="admin-row-info">
                <strong>{c.name}</strong>
                <span className="muted tiny">ID: {c.id}</span>
              </div>
              <button
                className="icon-btn"
                title="Tahrirlash"
                onClick={() => {
                  setEditing(c.id);
                  setForm({ name: c.name, icon: c.icon, color: c.color });
                }}
              >
                <Icon name="pencil" size={16} />
              </button>
              <button className="icon-btn danger" title="O'chirish" onClick={() => void remove(c)}>
                <Icon name="x" size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MessagesTab({
  messages,
  onChanged,
  notify,
}: {
  messages: AdminMessage[];
  onChanged: () => Promise<void>;
  notify: (text: string, icon?: string) => void;
}) {
  const remove = async (m: AdminMessage) => {
    if (!window.confirm(`"${m.text.slice(0, 60)}" xabarini o'chirasizmi?`)) return;
    try {
      await adminDeleteMessage(m.id);
      notify("Xabar o'chirildi", "🗑️");
      await onChanged();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  return (
    <div className="card admin-list">
      <SectionHead title="Oxirgi xabarlar" sub="Chatdagi xabarlarni moderatsiya qiling" />
      {messages.length === 0 && <p className="muted small">Hali chatda xabar yo'q.</p>}
      <div className="admin-rows">
        {messages.map((m) => (
          <div className="admin-row" key={m.id}>
            <span className="admin-thumb" style={{ background: `${m.user.color}22`, color: m.user.color }}>
              {m.user.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="admin-row-info">
              <strong>{m.user.name}</strong>
              <span className="muted tiny">
                #{m.room} · {formatUzDateTime(m.createdAt)}
              </span>
              <span className="small">{m.text}</span>
            </div>
            <button className="icon-btn danger" title="Xabarni o'chirish" onClick={() => void remove(m)}>
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function UsersTab({ users }: { users: (Profile & { joined?: string })[] }) {
  const { profile } = useStore();

  return (
    <div className="card admin-list">
      <SectionHead
        title="O'quvchilar"
        sub="Admin huquqi faqat sayt egasi hisobiga biriktirilgan — bu ro'yxat faqat ko'rish uchun"
      />
      <div className="admin-rows">
        {users.map((u) => (
          <div className="admin-row" key={u.id}>
            <Avatar text={u.name.slice(0, 2).toUpperCase()} color={u.color} size={34} picture={u.picture} />
            <div className="admin-row-info">
              <strong>
                {u.name} {u.id === profile?.id && <span className="muted tiny">(siz)</span>}
              </strong>
              <span className="muted tiny">
                {u.role === "admin" ? "🛡️ admin" : "o'quvchi"} · {u.xp.toLocaleString("ru")} XP · 🔥 {u.streak}
                {u.joined ? ` · ${formatUzDate(u.joined)}` : ""}
              </span>
            </div>
            {u.role === "admin" && <span className="mini-tag ok">egasi</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function TestsTab({ onChanged, notify }: { onChanged: () => Promise<void>; notify: (text: string, icon?: string) => void }) {
  const [tests, setTests] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [questions, setQuestions] = useState<{ q: string; options: string[]; answer: number; explain: string }[]>([
    { q: "", options: ["", "", "", ""], answer: 0, explain: "" },
  ]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await adminGetTests();
      setTests(res.tests);
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addQ = () => setQuestions((q) => [...q, { q: "", options: ["", "", "", ""], answer: 0, explain: "" }]);
  const removeQ = (i: number) => setQuestions((q) => q.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!title.trim()) {
      notify("Test nomini kiriting", "⚠️");
      return;
    }
    const qs = questions
      .map((q) => ({ q: q.q.trim(), options: q.options.map((o) => o.trim()), answer: q.answer, explain: q.explain.trim() }))
      .filter((q) => q.q && q.options.every((o) => o));
    if (!qs.length) {
      notify("Kamida bitta to'liq savol kiriting", "⚠️");
      return;
    }
    setBusy(true);
    try {
      await adminCreateTest({ title: title.trim(), description: desc.trim(), questions: qs });
      notify("Test qo'shildi", "✅");
      setTitle("");
      setDesc("");
      setQuestions([{ q: "", options: ["", "", "", ""], answer: 0, explain: "" }]);
      await load();
      await onChanged();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Testni o'chirasizmi?")) return;
    try {
      await adminDeleteTest(id);
      notify("Test o'chirildi", "🗑️");
      await load();
      await onChanged();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  return (
    <div className="admin-grid">
      <div className="card admin-form">
        <SectionHead title="Yangi test" sub="Savollar, variantlar va to'g'ri javob" />
        <label className="field">
          <span>Nom</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Masalan: Algebra testi" />
        </label>
        <label className="field">
          <span>Tavsif</span>
          <textarea value={desc} rows={2} onChange={(e) => setDesc(e.target.value)} placeholder="Qisqacha" />
        </label>
        {questions.map((q, qi) => (
          <div className="card" key={qi} style={{ marginBottom: 12 }}>
            <div className="row between">
              <strong>Savol {qi + 1}</strong>
              <button className="icon-btn danger" onClick={() => removeQ(qi)}>
                <Icon name="x" size={14} />
              </button>
            </div>
            <label className="field">
              <span>Savol matni</span>
              <input value={q.q} onChange={(e) => setQuestions((qs) => qs.map((x, i) => (i === qi ? { ...x, q: e.target.value } : x)))} />
            </label>
            {q.options.map((opt, oi) => (
              <label className="field" key={oi}>
                <span>Variant {String.fromCharCode(65 + oi)}</span>
                <div className="row gap">
                  <input value={opt} onChange={(e) => setQuestions((qs) => qs.map((x, i) => (i === qi ? { ...x, options: x.options.map((o, j) => (j === oi ? e.target.value : o)) } : x)))} />
                  <input type="radio" checked={q.answer === oi} onChange={() => setQuestions((qs) => qs.map((x, i) => (i === qi ? { ...x, answer: oi } : x)))} />
                </div>
              </label>
            ))}
            <label className="field">
              <span>Izoh (ixtiyoriy)</span>
              <input value={q.explain} onChange={(e) => setQuestions((qs) => qs.map((x, i) => (i === qi ? { ...x, explain: e.target.value } : x)))} />
            </label>
          </div>
        ))}
        <button className="btn ghost sm" onClick={addQ}>
          <Icon name="plus" size={14} /> Savol qo'shish
        </button>
        <div className="row gap mt">
          <button className="btn primary" onClick={() => void submit()} disabled={busy}>
            <Icon name="plus" size={16} /> {busy ? "Saqlanmoqda..." : "Testni saqlash"}
          </button>
        </div>
      </div>
      <div className="card admin-list">
        <SectionHead title="Testlar" sub={`${tests.length} ta`} />
        <div className="admin-rows">
          {tests.map((t) => (
            <div className="admin-row" key={t.id}>
              <div className="admin-row-info">
                <strong>{t.title}</strong>
                <span className="muted tiny">
                  {Array.isArray(t.questions) ? t.questions.length : 0} savol · {formatUzDate(t.created_at)}
                </span>
              </div>
              <button className="icon-btn danger" title="O'chirish" onClick={() => void remove(t.id)}>
                <Icon name="x" size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BattleQuestionsTab({ notify }: { notify: (text: string, icon?: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [answer, setAnswer] = useState(0);
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await adminGetBattleQuestions();
      setItems(res.questions);
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    if (!q.trim() || !options.every((o) => o.trim())) {
      notify("Savol va barcha variantlarni kiriting", "⚠️");
      return;
    }
    setBusy(true);
    try {
      await adminCreateBattleQuestion({ q: q.trim(), options: options.map((o) => o.trim()), answer, subject: subject.trim() });
      notify("Savol qo'shildi", "✅");
      setQ("");
      setOptions(["", "", "", ""]);
      setAnswer(0);
      setSubject("");
      await load();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Savolni o'chirasizmi?")) return;
    try {
      await adminDeleteBattleQuestion(id);
      notify("Savol o'chirildi", "🗑️");
      await load();
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  return (
    <div className="admin-grid">
      <div className="card admin-form">
        <SectionHead title="Yangi bellashuv savoli" sub="4 variant, to'g'ri javobni belgilang" />
        <label className="field">
          <span>Savol</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Savol matni" />
        </label>
        {options.map((opt, i) => (
          <label className="field" key={i}>
            <span>Variant {String.fromCharCode(65 + i)}</span>
            <div className="row gap">
              <input value={opt} onChange={(e) => setOptions((o) => o.map((x, j) => (j === i ? e.target.value : x)))} />
              <input type="radio" checked={answer === i} onChange={() => setAnswer(i)} />
            </div>
          </label>
        ))}
        <label className="field">
          <span>Fan (ixtiyoriy)</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="mat, eng..." />
        </label>
        <button className="btn primary" onClick={() => void submit()} disabled={busy}>
          <Icon name="plus" size={16} /> {busy ? "Saqlanmoqda..." : "Savolni saqlash"}
        </button>
      </div>
      <div className="card admin-list">
        <SectionHead title="Bellashuv savollari" sub={`${items.length} ta`} />
        <div className="admin-rows">
          {items.map((it) => (
            <div className="admin-row" key={it.id}>
              <div className="admin-row-info">
                <strong>{it.q}</strong>
                <span className="muted tiny">
                  {Array.isArray(it.options) ? it.options.length : 0} variant · to'g'ri: {String.fromCharCode(65 + (it.answer ?? 0))}
                </span>
              </div>
              <button className="icon-btn danger" title="O'chirish" onClick={() => void remove(it.id)}>
                <Icon name="x" size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
