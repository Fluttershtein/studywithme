import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { deleteMessage, editMessage, getMessages, getOnlinePlayers, getReactions, getRooms, getUserPublic, pingPresence, reactMessage, sendMessage, type BattlePlayer, type ChatMessage, type ProfileDetail, type RoomInfo } from "../api";
import { useStore } from "../store";
import { Icon } from "./Icons";
import { Avatar } from "./ui";

const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "😡", "🔥", "🎉", "👏", "💯", "😍", "🤔"];
const initials = (name: string) => name.slice(0, 2).toUpperCase();
const clock = (iso: string) => new Date(iso).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });

type Sheet = { id: number; mode: "actions" | "emoji" | "delete" };

export default function Community() {
  const { profile, notify, stats } = useStore();
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [room, setRoom] = useState("umumiy");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [online, setOnline] = useState(0);
  const [members, setMembers] = useState<BattlePlayer[]>([]);
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [viewUser, setViewUser] = useState<ProfileDetail | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const pressTimers = useRef<Record<number, number>>({});
  const lastTouchRef = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef(0);

  const mergeMessages = (prev: ChatMessage[], incoming: ChatMessage[]) => {
    if (!incoming.length) return prev;
    const map = new Map(prev.map((m) => [m.id, m]));
    for (const m of incoming) {
      const existing = map.get(m.id);
      if (existing) {
        map.set(m.id, { ...existing, ...m, user: m.user ?? existing.user, reactions: m.reactions ?? existing.reactions });
      } else {
        map.set(m.id, m);
      }
    }
    return [...map.values()].sort((a, b) => a.id - b.id).slice(-120);
  };

  const startPress = (id: number, e?: { pointerType?: string }) => {
    // Ignore the synthetic mouse events that browsers fire after a touch,
    // otherwise they cancel the real press timer on phones.
    if (e?.pointerType === "mouse" && Date.now() - lastTouchRef.current < 800) return;
    if (e?.pointerType === "touch") lastTouchRef.current = Date.now();
    if (pressTimers.current[id]) window.clearTimeout(pressTimers.current[id]);
    pressTimers.current[id] = window.setTimeout(() => {
      setSheet({ id, mode: "actions" });
      delete pressTimers.current[id];
    }, 420);
  };
  const clearPress = (id: number, e?: { pointerType?: string }) => {
    if (e?.pointerType === "mouse" && Date.now() - lastTouchRef.current < 800) return;
    if (pressTimers.current[id]) {
      window.clearTimeout(pressTimers.current[id]);
      delete pressTimers.current[id];
    }
  };
  const handleContextMenu = (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    e.stopPropagation();
    setSheet({ id, mode: "actions" });
  };
  const roomRef = useRef(room);
  roomRef.current = room;

  const loadRooms = useCallback(async () => {
    try {
      const res = await getRooms();
      setRooms(res.rooms);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    loadRooms();
    const t = window.setInterval(loadRooms, 20000);
    return () => window.clearInterval(t);
  }, [loadRooms]);

  useEffect(() => {
    setMessages([]);
    lastIdRef.current = 0;
    let stopped = false;

    const pull = async () => {
      try {
        const res = await getMessages(roomRef.current, lastIdRef.current);
        if (stopped) return;
        if (res.messages.length) {
          lastIdRef.current = res.messages[res.messages.length - 1].id;
          setMessages((prev) => mergeMessages(prev, res.messages));
        }
        setOnline(res.online);
      } catch {
        /* offline poll */
      }
    };

    pull();
    const poll = window.setInterval(pull, 1500);
    const presence = window.setInterval(() => pingPresence(roomRef.current).catch(() => undefined), 15000);
    const reactPoll = window.setInterval(async () => {
      try {
        const ids = messagesRef.current.map((m) => m.id);
        if (!ids.length) return;
        const r = await getReactions(roomRef.current, ids);
        setMessages((prev) =>
          prev.map((m) => {
            const rr = r.reactions[String(m.id)];
            return rr ? { ...m, reactions: rr } : m;
          })
        );
      } catch {
        /* ignore */
      }
    }, 1500);
    return () => {
      stopped = true;
      window.clearInterval(poll);
      window.clearInterval(presence);
      window.clearInterval(reactPoll);
    };
  }, [room]);

  useEffect(() => {
    const load = () => getOnlinePlayers().then((r) => setMembers(r.players)).catch(() => undefined);
    load();
    const t = window.setInterval(load, 20000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  useEffect(() => {
    if (editingId === null) return;
    document.querySelector(".msg-edit")?.scrollIntoView({ block: "nearest" });
  }, [editingId]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheet(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheet]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Faqat rasm", "⚠️");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      notify("Rasm 3 MB dan katta bo'lmasin", "⚠️");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const max = 640;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setImage(canvas.toDataURL("image/jpeg", 0.8));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const send = async () => {
    const value = text.trim();
    if ((!value && !image) || sending) return;
    setSending(true);
    const img = image;
    const rt = replyTo;
    setText("");
    setImage(null);
    setReplyTo(null);
    try {
      await sendMessage(room, value, img, rt);
      const res = await getMessages(room, lastIdRef.current);
      if (res.messages.length) {
        lastIdRef.current = res.messages[res.messages.length - 1].id;
        setMessages((prev) => mergeMessages(prev, res.messages));
      }
      setOnline(res.online);
    } catch (err) {
      notify((err as Error).message, "⚠️");
      setText(value);
      setImage(img);
    } finally {
      setSending(false);
    }
  };

  const saveEdit = async (id: number) => {
    const value = editText.trim();
    if (!value) {
      notify("Xabar bo'sh bo'lmasin", "⚠️");
      return;
    }
    try {
      await editMessage(room, id, value);
      setEditingId(null);
      const res = await getMessages(room, id - 1);
      if (res.messages.length) {
        lastIdRef.current = Math.max(lastIdRef.current, res.messages[res.messages.length - 1].id);
        setMessages((prev) => {
          const map = new Map(prev.map((m) => [m.id, m]));
          for (const m of res.messages) map.set(m.id, m);
          return [...map.values()].sort((a, b) => a.id - b.id).slice(-120);
        });
      }
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  const removeMsg = async (id: number) => {
    setSheet(null);
    try {
      await deleteMessage(room, id);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      notify("Xabar o'chirildi", "🗑️");
    } catch (err) {
      notify((err as Error).message, "⚠️");
    }
  };

  const addReaction = async (id: number, emoji: string) => {
    try {
      await reactMessage(room, id, emoji);
      const res = await getMessages(room, id - 1);
      if (res.messages.length) {
        lastIdRef.current = Math.max(lastIdRef.current, res.messages[res.messages.length - 1].id);
        setMessages((prev) => mergeMessages(prev, res.messages));
      }
    } catch {
      /* ignore */
    }
  };

  const current = rooms.find((r) => r.id === room);
  const sheetMsg = sheet ? messages.find((m) => m.id === sheet.id) : undefined;
  const sheetMine = sheetMsg?.user.id === profile?.id;

  return (
    <div className="page community-page">
      <div className="page-head">
        <div>
          <h1>Jamiyat</h1>
          <p className="muted">Real o'quvchilar bilan jonli suhbat — xabarlar darhol yetib boradi</p>
        </div>
        {profile?.role === "admin" && (
          <span className="pill">
            <span className="live-dot" /> {stats.online} o'quvchi onlayn · {stats.users} ro'yxatdan o'tgan
          </span>
        )}
      </div>

      <div className="chat-layout">
        <aside className="card room-panel">
          <h3>Xonalar</h3>
          <div className="room-list">
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`room-item ${room === r.id ? "active" : ""}`}
                onClick={() => setRoom(r.id)}
              >
                <span className="room-dot" style={{ background: r.color }} />
                <span className="room-info">
                  <strong>#{r.name}</strong>
                  <span className="muted tiny">{r.online} onlayn</span>
                </span>
              </button>
            ))}
          </div>

          <h3 className="mt">Onlayn</h3>
          <div className="member-list">
            {members.length === 0 && <p className="muted small">Hozircha boshqa hech kim onlayn emas.</p>}
            {members.map((p) => (
              <button
                type="button"
                className="member"
                key={p.id}
                onClick={() =>
                  void getUserPublic(p.id)
                    .then((r) => setViewUser(r))
                    .catch(() => undefined)
                }
              >
                <Avatar text={initials(p.name)} color={p.color} size={30} picture={p.picture} />
                <span className="small">{p.name}</span>
                <span className="online-dot" />
              </button>
            ))}
          </div>
        </aside>

        <section className="card chat-panel">
          <div className="chat-head">
            <div className="chat-title">
              <h3>#{current?.name ?? room}</h3>
              <p className="muted tiny">{current?.topic ?? "Jonli suhbat"}</p>
            </div>
            <span className="pill soft">
              <Icon name="users" size={14} /> {online}
            </span>
          </div>

          <div className="chat-body">
            {messages.length === 0 && (
              <p className="muted small center mt">Birinchi xabarni siz yozing — hamma ko'radi.</p>
            )}
            {messages.map((m) => {
              const mine = m.user.id === profile?.id;
              return (
                <div
                  className={`msg ${mine ? "me" : ""}`}
                  key={m.id}
                  onPointerDown={(e) => startPress(m.id, e)}
                  onPointerUp={(e) => clearPress(m.id, e)}
                  onPointerLeave={(e) => clearPress(m.id, e)}
                  onPointerCancel={(e) => clearPress(m.id, e)}
                  onContextMenu={(e) => handleContextMenu(e, m.id)}
                >
                  <Avatar
                    text={initials(m.user.name)}
                    color={m.user.color}
                    size={36}
                    picture={m.user.picture}
                    onClick={() =>
                      void getUserPublic(m.user.id)
                        .then((r) => setViewUser(r))
                        .catch(() => undefined)
                    }
                  />
                  <div className="msg-body">
                    <div className="msg-meta">
                      <strong>{mine ? "Siz" : m.user.name}</strong>
                      <span className="muted tiny">{clock(m.createdAt)}</span>
                      <button
                        type="button"
                        className="msg-more"
                        aria-label="Xabar amallari"
                        onClick={() => setSheet({ id: m.id, mode: "actions" })}
                      >
                        <Icon name="more" size={15} />
                      </button>
                    </div>
                    {editingId === m.id ? (
                      <div className="msg-edit">
                        <input
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          maxLength={500}
                          autoFocus
                          aria-label="Xabarni tahrirlash"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void saveEdit(m.id);
                            if (e.key === "Escape") setEditingId(null);
                          }}
                        />
                        <div className="msg-edit-actions">
                          <button className="btn primary sm" onClick={() => void saveEdit(m.id)}>
                            Saqlash
                          </button>
                          <button className="btn ghost sm" onClick={() => setEditingId(null)}>
                            Bekor qilish
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {m.reply && (
                          <div className="reply-quote">
                            <strong className="tiny">{m.reply.user.name}</strong>
                            <p className="tiny muted reply-quote-text">{m.reply.text || "📎 rasm"}</p>
                          </div>
                        )}
                        {m.text && <p className="msg-text">{m.text}</p>}
                        {m.image && <img className="msg-image" src={m.image} alt="Yuborilgan rasm" />}
                        {m.updatedAt && <span className="muted tiny">(tahrirlangan)</span>}
                      </>
                    )}
                    {m.reactions.length > 0 && (
                      <div className="reactions">
                        {m.reactions.map((r) => (
                          <button
                            key={r.emoji}
                            type="button"
                            className={`reaction-chip ${r.mine ? "mine" : ""}`}
                            onClick={() => void addReaction(m.id, r.emoji)}
                          >
                            {r.emoji} {r.count}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="reaction-add"
                          aria-label="Reaksiya qo'shish"
                          onClick={() => setSheet({ id: m.id, mode: "emoji" })}
                        >
                          <Icon name="plus" size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          <div className="chat-composer">
            {(replyTo || image) && (
              <div className="composer-extras">
                {replyTo && (
                  <div className="composer-chip reply">
                    <span className="tiny muted composer-chip-text">
                      Javob: {messages.find((x) => x.id === replyTo)?.user.name ?? ""}
                    </span>
                    <button className="composer-chip-x" aria-label="Javobni bekor qilish" onClick={() => setReplyTo(null)}>
                      <Icon name="x" size={12} />
                    </button>
                  </div>
                )}
                {image && (
                  <div className="composer-chip">
                    <img src={image} alt="Yuboriladigan rasm" />
                    <button className="composer-chip-x" aria-label="Rasmni olib tashlash" onClick={() => setImage(null)}>
                      <Icon name="x" size={12} />
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="composer-row">
              <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={handleImagePick} />
              <button
                type="button"
                className="composer-icon-btn"
                onClick={() => imageInputRef.current?.click()}
                disabled={sending}
                title="Rasm qo'shish"
                aria-label="Rasm qo'shish"
              >
                <Icon name="plus" size={18} />
              </button>
              <input
                className="composer-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                maxLength={500}
                enterKeyHint="send"
                autoComplete="off"
                placeholder={`#${current?.name ?? room} ga xabar yozing...`}
              />
              <button
                type="button"
                className="btn primary composer-send"
                onClick={() => void send()}
                disabled={sending || (!text.trim() && !image)}
                aria-label="Yuborish"
              >
                <Icon name="send" size={17} /> <span className="send-label">Yuborish</span>
              </button>
            </div>
          </div>
        </section>

        <aside className="card live-rooms">
          <h3>Jonli statistika</h3>
          <p className="muted small">Barchasi real vaqtda yangilanadi</p>
          <div className="study-room">
            <span className="sr-icon">💬</span>
            <div>
              <strong>Xabarlar</strong>
              <p className="muted tiny">har 1.5 soniyada sinxron</p>
            </div>
          </div>
          <div className="study-room">
            <span className="sr-icon">🟢</span>
            <div>
              <strong>{online} kishi shu xonada</strong>
              <p className="muted tiny">real presence</p>
            </div>
          </div>
          {profile?.role === "admin" && (
            <div className="study-room">
              <span className="sr-icon">🌐</span>
              <div>
                <strong>{stats.users} ro'yxatdan o'tgan</strong>
                <p className="muted tiny">haqiqiy o'quvchilar</p>
              </div>
            </div>
          )}
          <div className="card-soft">
            <p className="muted small">
              Chatdagi har bir xabar serverda saqlanadi. Sahifani yangilasangiz ham tarix joyida qoladi.
            </p>
          </div>
        </aside>
      </div>

      {(sheet && sheetMsg || viewUser) &&
        createPortal(
          <>
      {sheet && sheetMsg && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="msg-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="msg-sheet-head">
              <Avatar
                text={initials(sheetMsg.user.name)}
                color={sheetMsg.user.color}
                size={34}
                picture={sheetMsg.user.picture}
              />
              <div className="msg-sheet-who">
                <strong>{sheetMine ? "Siz" : sheetMsg.user.name}</strong>
                <span className="muted tiny">{clock(sheetMsg.createdAt)}</span>
              </div>
              <button className="icon-btn" onClick={() => setSheet(null)} aria-label="Yopish">
                <Icon name="x" size={16} />
              </button>
            </div>

            {sheet.mode === "actions" && (
              <div className="msg-sheet-actions">
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo(sheetMsg.id);
                    setSheet(null);
                  }}
                >
                  <span className="sheet-ico">
                    <Icon name="send" size={16} />
                  </span>
                  Javob berish
                </button>
                <button type="button" onClick={() => setSheet({ id: sheetMsg.id, mode: "emoji" })}>
                  <span className="sheet-ico">😊</span>
                  Reaksiya
                </button>
                {sheetMine && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(sheetMsg.id);
                      setEditText(sheetMsg.text ?? "");
                      setSheet(null);
                    }}
                  >
                    <span className="sheet-ico">
                      <Icon name="pencil" size={16} />
                    </span>
                    Tahrirlash
                  </button>
                )}
                {sheetMine && (
                  <button type="button" className="danger" onClick={() => setSheet({ id: sheetMsg.id, mode: "delete" })}>
                    <span className="sheet-ico">
                      <Icon name="x" size={16} />
                    </span>
                    O'chirish
                  </button>
                )}
              </div>
            )}

            {sheet.mode === "emoji" && (
              <div className="msg-sheet-emojis">
                {REACTIONS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      void addReaction(sheetMsg.id, e);
                      setSheet(null);
                    }}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}

            {sheet.mode === "delete" && (
              <div className="msg-sheet-confirm">
                <p className="small">Bu xabar hamma uchun o'chiriladi. Davom etasizmi?</p>
                <div className="row gap wrap">
                  <button className="btn danger sm" onClick={() => void removeMsg(sheetMsg.id)}>
                    O'chirish
                  </button>
                  <button className="btn ghost sm" onClick={() => setSheet(null)}>
                    Bekor qilish
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {viewUser && (
        <div className="modal-backdrop" onClick={() => setViewUser(null)}>
          <div className="modal card profile-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row between center">
              <h3>Profil</h3>
              <button className="btn ghost sm" onClick={() => setViewUser(null)} aria-label="Yopish">
                <Icon name="x" size={15} />
              </button>
            </div>
            <div className="modal-ident">
              <Avatar
                text={viewUser.user.name.slice(0, 2).toUpperCase()}
                color={viewUser.user.color}
                size={64}
                picture={viewUser.user.picture}
              />
              <div className="modal-ident-info">
                <h2>{viewUser.user.name}</h2>
                <p className="muted small">{viewUser.user.role === "admin" ? "Administrator" : "O'quvchi"}</p>
                <p className="muted tiny">
                  {viewUser.user.xp} XP · {viewUser.user.streak} kun streak · #{viewUser.rank} / {viewUser.totalUsers}
                </p>
              </div>
            </div>
            <div className="kv-list mt">
              <div className="kv-row">
                <span className="muted small">Yakunlangan darslar</span>
                <strong className="mono small">
                  {viewUser.lessons.done}/{viewUser.lessons.total}
                </strong>
              </div>
              <div className="kv-row">
                <span className="muted small">Test urinishlari</span>
                <strong className="mono small">{viewUser.tests.attempts}</strong>
              </div>
              <div className="kv-row">
                <span className="muted small">Mashqlar</span>
                <strong className="mono small">{viewUser.practice}</strong>
              </div>
              <div className="kv-row">
                <span className="muted small">Xabarlar</span>
                <strong className="mono small">{viewUser.messages}</strong>
              </div>
              <div className="kv-row">
                <span className="muted small">Bellashuvlar</span>
                <strong className="mono small">
                  {viewUser.battles.games} ({viewUser.battles.wins} g'alaba)
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
          </>,
          document.body
        )}
    </div>
  );
}
