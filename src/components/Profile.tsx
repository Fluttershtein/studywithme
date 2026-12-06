import { useCallback, useEffect, useRef, useState } from "react";
import { getProfileDetail, updateProfilePicture, type ProfileDetail } from "../api";
import { formatUzDate } from "../format";
import { levelInfo, useStore } from "../store";
import { Icon } from "./Icons";
import { Avatar, Bar, Ring, SectionHead } from "./ui";

const COLORS = ["#7c5cff", "#3ddcff", "#c6ff4a", "#ff5ca8", "#ffb340", "#4ade80", "#a78bfa", "#f472b6"];

const ACHIEVEMENTS: Record<string, { icon: string; name: string; desc: string }> = {
  first_lesson: { icon: "🎬", name: "Birinchi qadam", desc: "1 ta video dars yakunlandi" },
  five_lessons: { icon: "📚", name: "Kitobxon", desc: "5 ta dars yakunlandi" },
  ten_tests: { icon: "📝", name: "Sinovchi", desc: "10 ta test yechildi" },
  sniper: { icon: "🎯", name: "Snayper", desc: "Testda 100% natija" },
  first_win: { icon: "⚔️", name: "Jangchi", desc: "Birinchi bellashuv g'alabasi" },
  practicer: { icon: "⚡", name: "Tezkor", desc: "Mashqlarda 50 ta to'g'ri javob" },
  streak7: { icon: "🔥", name: "7 kun streak", desc: "Bir hafta uzluksiz o'qish" },
  xp1000: { icon: "💎", name: "1000 XP", desc: "Birinchi ming XP to'plandi" },
  ai_friend: { icon: "🤖", name: "AI do'st", desc: "AI ustoz bilan 10 suhbat" },
  podium: { icon: "🏆", name: "Podium", desc: "Reytingda eng yaxshi 3 talik" },
};

const timeAgo = (ms: number) => {
  const diff = Math.max(0, Date.now() - ms);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "hozir";
  if (min < 60) return `${min} daqiqa oldin`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  return `${days} kun oldin`;
};

export default function Profile() {
  const { profile, state, setName, setColor, notify, refreshProfile } = useStore();
  const [data, setData] = useState<ProfileDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setNameInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getProfileDetail();
      setData(res);
      setNameInput((prev) => (editing ? prev : res.user.name));
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status !== 401) notify((err as Error).message, "⚠️");
    }
  }, [editing, notify]);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 10000);
    return () => window.clearInterval(t);
  }, [load]);

  const lvl = levelInfo(data?.user.xp ?? state.xp);
  const me = data?.user ?? profile;
  const winRate = data && data.battles.games > 0 ? Math.round((data.battles.wins / data.battles.games) * 100) : 0;

  const resizeToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error("Canvas ishlamadi"));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Rasm yuklanmadi"));
      };
      img.src = url;
    });

  const handlePictureFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Faqat rasm fayli tanlang", "⚠️");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      notify("Rasm 4 MB dan katta bo'lmasin", "⚠️");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await resizeToDataUrl(file);
      await updateProfilePicture(dataUrl);
      await refreshProfile();
      await load();
      notify("Profil rasmi yangilandi", "🖼️");
    } catch (err) {
      notify((err as Error).message, "⚠️");
    } finally {
      setUploading(false);
    }
  };

  const removePicture = async () => {
    setUploading(true);
    try {
      await updateProfilePicture(null);
      await refreshProfile();
      await load();
      notify("Profil rasmi o'chirildi", "🗑️");
    } catch (err) {
      notify((err as Error).message, "⚠️");
    } finally {
      setUploading(false);
    }
  };

  const saveName = async () => {
    const value = name.trim();
    if (value.length < 2) {
      notify("Ism kamida 2 ta belgidan iborat bo'lsin", "⚠️");
      return;
    }
    setSaving(true);
    await setName(value);
    setSaving(false);
    setEditing(false);
    await load();
    await refreshProfile();
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Profil</h1>
          <p className="muted">Progress, yutuqlar va statistika real vaqtda serverdan yangilanadi</p>
        </div>
        <div className="exam-summary">
          <span className="pill">
            <span className="live-dot" /> {data?.online ?? 0} onlayn
          </span>
          <span className="pill">
            <Icon name="trophy" size={15} /> #{data?.rank ?? "—"} / {data?.totalUsers ?? "—"}
          </span>
        </div>
      </div>

      <section className="card profile-hero">
        <div className="profile-ident">
          {me?.picture ? (
            <img className="profile-photo" src={me.picture} alt={me.name} referrerPolicy="no-referrer" />
          ) : (
            <Avatar text={(me?.name ?? "??").slice(0, 2).toUpperCase()} color={me?.color ?? "#7c5cff"} size={86} picture={me?.picture} />
          )}
          <div className="profile-meta">
            {editing ? (
              <div className="name-edit">
                <input
                  value={name}
                  maxLength={32}
                  autoFocus
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void saveName();
                    if (e.key === "Escape") setEditing(false);
                  }}
                  placeholder="Ismingiz"
                />
                <button className="btn primary sm" onClick={() => void saveName()} disabled={saving}>
                  <Icon name="check" size={16} /> Saqlash
                </button>
                <button className="btn ghost sm" onClick={() => setEditing(false)}>
                  Bekor
                </button>
              </div>
            ) : (
              <div className="row gap center wrap">
                <h2>{me?.name ?? "O'quvchi"}</h2>
                <button className="icon-btn" title="Ismni tahrirlash" onClick={() => setEditing(true)}>
                  <Icon name="pencil" size={16} />
                </button>
                {me?.role === "admin" && <span className="mini-tag ok">🛡️ admin</span>}
              </div>
            )}
            {me?.email && (
              <p className="profile-email">
                <Icon name="check" size={13} /> {me.email}
                <span className="muted tiny">· tasdiqlangan hisob</span>
              </p>
            )}
            <p className="muted small">
              {lvl.title} · {lvl.level}-daraja · {data ? `A'zo: ${formatUzDate(data.memberSince)}` : "—"}
            </p>
            <div className="color-row">
              {COLORS.map((c) => (
                <button
                  key={c}
                  className={`swatch ${me?.color === c ? "active" : ""}`}
                  style={{ background: c }}
                  title="Avatar rangini o'zgartirish"
                  onClick={() => void setColor(c).then(load)}
                />
              ))}
            </div>
            <div className="row gap center wrap mt-sm">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handlePictureFile}
              />
              <button
                className="btn ghost sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="pencil" size={15} /> {uploading ? "Yuklanmoqda..." : "Profil rasmini o'zgartirish"}
              </button>
              {me?.picture && (
                <button className="btn ghost sm" disabled={uploading} onClick={() => void removePicture()}>
                  <Icon name="x" size={15} /> Rasmni o'chirish
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="profile-stats">
          <div className="p-stat">
            <span className="muted tiny">UMUMIY XP</span>
            <strong className="mono">{(me?.xp ?? 0).toLocaleString("ru")}</strong>
          </div>
          <div className="p-stat">
            <span className="muted tiny">TANGALAR</span>
            <strong className="mono">{(me?.coins ?? 0).toLocaleString("ru")}</strong>
          </div>
          <div className="p-stat">
            <span className="muted tiny">STREAK</span>
            <strong className="mono">🔥 {me?.streak ?? 0}</strong>
          </div>
          <div className="p-stat">
            <span className="muted tiny">FAOL KUNLAR</span>
            <strong className="mono">{data?.activeDays ?? 0}</strong>
          </div>
        </div>
      </section>

      <div className="profile-grid">
        <div className="profile-col">
          <div className="card level-card">
            <Ring percent={lvl.percent} size={132} stroke={11}>
              <span className="ring-value">{lvl.level}</span>
              <span className="ring-label">daraja</span>
            </Ring>
            <div className="level-info">
              <SectionHead title={lvl.title} sub={`${lvl.into}/${lvl.need} XP`} />
              <p className="muted small">
                Keyingi darajaga {lvl.need - lvl.into} XP qoldi. Har bir dars, test va g'alaba sizni yuqoriga
                olib chiqadi.
              </p>
              <Bar value={lvl.percent} />
            </div>
          </div>

          <div className="card">
            <SectionHead
              title="Kategoriyalar bo'yicha progress"
              sub={data ? `${data.lessons.done}/${data.lessons.total} dars yakunlangan` : "Yuklanmoqda..."}
            />
            {data && data.categories.length === 0 && (
              <p className="muted small">Hali kategoriya yo'q. Admin paneldan o'zingiz nom berib qo'shing.</p>
            )}
            <div className="cat-progress-list">
              {data?.categories.map((c) => {
                const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
                return (
                  <div className="cat-progress" key={c.id}>
                    <span className="cat-icon" style={{ background: `${c.color}22` }}>
                      {c.icon}
                    </span>
                    <div className="cat-body">
                      <div className="row between">
                        <strong className="small">{c.name}</strong>
                        <span className="mono tiny muted">
                          {c.done}/{c.total}
                        </span>
                      </div>
                      <Bar value={pct} tone={c.color} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <SectionHead title="XP tarixi" sub="Oxirgi 12 ta yutuq" />
            {data && data.recentXp.length === 0 && (
              <p className="muted small">Hali XP yo'q — birinchi darsni yakunlang!</p>
            )}
            <div className="xp-feed">
              {data?.recentXp.map((e, i) => (
                <div className="xp-item" key={`${e.at}-${i}`}>
                  <span className="xp-dot" />
                  <span className="grow">+{e.amount} XP</span>
                  <span className="muted tiny">{timeAgo(e.at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="profile-col">
          <div className="card">
            <SectionHead
              title="Yutuqlar"
              sub={`${data?.achievements.length ?? 0}/${Object.keys(ACHIEVEMENTS).length} ochilgan`}
            />
            <div className="ach-grid">
              {Object.entries(ACHIEVEMENTS).map(([id, a]) => {
                const earned = data?.achievements.includes(id) ?? false;
                return (
                  <div className={`ach ${earned ? "earned" : "locked"}`} key={id}>
                    <span className="ach-icon">{a.icon}</span>
                    <div>
                      <strong className="small">{a.name}</strong>
                      <p className="muted tiny">{a.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <SectionHead title="Faollik" sub="Barcha vaqt bo'yicha" />
            <div className="kv-list">
              <KV label="Yakunlangan darslar" value={`${data?.lessons.done ?? 0} / ${data?.lessons.total ?? 0}`} />
              <KV label="Test urinishlari" value={String(data?.tests.attempts ?? 0)} />
              <KV label="Eng yaxshi test" value={`${data?.tests.best ?? 0}%`} />
              <KV label="To'g'ri test javoblari" value={String(data?.tests.correct ?? 0)} />
              <KV label="Mashq javoblari" value={String(data?.practice ?? 0)} />
              <KV label="AI suhbatlar" value={String(data?.aiChats ?? 0)} />
              <KV label="Yozilgan xabarlar" value={String(data?.messages ?? 0)} />
            </div>
          </div>

          <div className="card">
            <SectionHead title="Bellashuvlar" sub={`${winRate}% g'alaba foizi`} />
            <div className="battle-mini">
              <div>
                <strong className="mono big">{data?.battles.wins ?? 0}</strong>
                <span className="muted tiny">g'alaba</span>
              </div>
              <div>
                <strong className="mono big">{data?.battles.draws ?? 0}</strong>
                <span className="muted tiny">durang</span>
              </div>
              <div>
                <strong className="mono big">{data?.battles.losses ?? 0}</strong>
                <span className="muted tiny">mag'lubiyat</span>
              </div>
            </div>
            <p className="muted small">Jami {data?.battles.games ?? 0} ta bellashuv o'tkazildi.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function KV({ label, value }: { label: string; value: string }) {
  return (
    <div className="kv-row">
      <span className="muted small">{label}</span>
      <strong className="mono small">{value}</strong>
    </div>
  );
}
