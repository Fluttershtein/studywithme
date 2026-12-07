import { Hono } from "hono";
import { resolveUser, type AuthUser } from "./auth";
import { battleBank } from "../shared/questions";
import { checkAuthRateLimit, clearSessionCookie, createSession, getSessionUserId, hashPassword, normalizeEmail, revokeSession, sessionCookie, validateCredentials, verifyPassword } from "./email-auth";

type Env = {
  DB: any;
  ASSETS: { fetch(request: Request): Promise<Response> };
  APP_ORIGIN: string;
  OWNER_SETUP_TOKEN?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
};

// Admin privileges are preserved for existing users and can only be granted
// during the one-time owner setup flow protected by a Worker secret.
type UserRow = {
  id: string;
  name: string;
  email: string | null;
  picture: string | null;
  xp: number;
  coins: number;
  streak: number;
  last_active: string | null;
  role: string;
  color: string;
  created_at: string;
};

const ROOMS = [
  { id: "umumiy", name: "Umumiy", topic: "Hamma uchun ochiq suhbat", color: "#7c5cff" },
];

const COLORS = ["#7c5cff", "#3ddcff", "#c6ff4a", "#ff5ca8", "#ffb340", "#4ade80", "#a78bfa", "#f472b6"];

// Older builds auto-created these categories. They are removed once (only when
// empty) so the owner names every category himself from the admin panel.
const LEGACY_SEED_IDS = ["mat", "eng", "fiz", "kim", "bio", "tar", "inf", "ona"];

const QUESTS: Record<string, { key: string; target: number; reward: number }> = {
  q_lesson: { key: "lessons", target: 1, reward: 40 },
  q_test: { key: "tests", target: 1, reward: 50 },
  q_practice: { key: "practice", target: 10, reward: 60 },
  q_ai: { key: "ai", target: 1, reward: 30 },
  q_battle: { key: "battle", target: 1, reward: 80 },
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT, picture TEXT,
    xp INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 250,
    streak INTEGER NOT NULL DEFAULT 0, last_active TEXT,
    role TEXT NOT NULL DEFAULT 'student', color TEXT NOT NULL DEFAULT '#7c5cff',
    created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS auth_credentials (
    user_id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
    password_salt TEXT NOT NULL, password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS auth_email_verifications (
    email TEXT PRIMARY KEY, name TEXT NOT NULL, password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS auth_password_resets (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL, used_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS auth_password_resets_user ON auth_password_resets (user_id)`,
  `CREATE INDEX IF NOT EXISTS auth_sessions_user ON auth_sessions (user_id)`,
  `CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions (expires_at)`,
  `CREATE TABLE IF NOT EXISTS auth_rate_limits (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, window_started_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS auth_rate_limits_expiry ON auth_rate_limits (expires_at)`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL DEFAULT '📚',
    color TEXT NOT NULL DEFAULT '#7c5cff', sort INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS videos (
    id TEXT PRIMARY KEY, category_id TEXT NOT NULL, title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '', youtube_id TEXT NOT NULL DEFAULT '',
    minutes INTEGER NOT NULL DEFAULT 10, xp INTEGER NOT NULL DEFAULT 50,
    sort INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, created_by TEXT)`,
  `CREATE TABLE IF NOT EXISTS progress (
    user_id TEXT NOT NULL, video_id TEXT NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, video_id))`,
  `CREATE TABLE IF NOT EXISTS lesson_watch (
    user_id TEXT NOT NULL, video_id TEXT NOT NULL,
    watched REAL NOT NULL DEFAULT 0, duration REAL NOT NULL DEFAULT 0,
    started_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, video_id))`,
  `CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, user_id TEXT NOT NULL,
    text TEXT NOT NULL DEFAULT '', image TEXT, audio TEXT, created_at TEXT NOT NULL, updated_at TEXT,
    reply_to INTEGER)`,
  `CREATE TABLE IF NOT EXISTS message_reactions (
    message_id INTEGER NOT NULL, user_id TEXT NOT NULL, emoji TEXT NOT NULL,
    PRIMARY KEY (message_id, user_id))`,
  `CREATE INDEX IF NOT EXISTS messages_room ON messages (room, id)`,
  `CREATE TABLE IF NOT EXISTS presence (
    user_id TEXT PRIMARY KEY, room TEXT NOT NULL DEFAULT 'umumiy', seen_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS activity (
    user_id TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL,
    value INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day, kind))`,
  `CREATE TABLE IF NOT EXISTS claims (
    user_id TEXT NOT NULL, day TEXT NOT NULL, quest_id TEXT NOT NULL,
    PRIMARY KEY (user_id, day, quest_id))`,
  `CREATE TABLE IF NOT EXISTS events (
    user_id TEXT NOT NULL, amount INTEGER NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS battles (
    id TEXT PRIMARY KEY, a_id TEXT NOT NULL, b_id TEXT NOT NULL,
    questions TEXT NOT NULL, started_at INTEGER NOT NULL,
    settled INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS battle_answers (
    battle_id TEXT NOT NULL, user_id TEXT NOT NULL, q_index INTEGER NOT NULL,
    choice INTEGER NOT NULL, correct INTEGER NOT NULL, at INTEGER NOT NULL,
    PRIMARY KEY (battle_id, user_id, q_index))`,
  `CREATE TABLE IF NOT EXISTS battle_queue (
    user_id TEXT PRIMARY KEY, joined_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS client_errors (
    id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, path TEXT NOT NULL,
    detail TEXT NOT NULL, status INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tests (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    category_id TEXT, questions TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL, created_by TEXT)`,
  `CREATE TABLE IF NOT EXISTS battle_questions (
    id TEXT PRIMARY KEY, q TEXT NOT NULL, options TEXT NOT NULL DEFAULT '[]',
    answer INTEGER NOT NULL DEFAULT 0, subject TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, created_by TEXT)`,
];

let schemaReady = false;
function ensureSchema(db: any): Promise<void> {
  if (schemaReady) return Promise.resolve();
  // Run schema setup per request so no promise is shared across requests
  // (cross-request promise resolution is dropped by the Workers runtime).
  return applySchema(db)
    .then(() => {
      schemaReady = true;
    })
    .catch((err) => {
      throw err;
    });
}

const SCHEMA_MARKER = "schema_ready_v6";

async function applySchema(db: any) {
  // Fast path for every fresh isolate: an initialized database answers this
  // single read immediately, so each new isolate no longer replays the whole
  // schema (which made the first request after a deploy take seconds).
  try {
    const done = await db.prepare("SELECT value FROM meta WHERE key = ?").bind(SCHEMA_MARKER).first();
    if (done) return;
  } catch {
    /* meta table does not exist yet: run the full setup below */
  }
  // A brand-new database answers each statement slowly, so the whole schema
  // goes out as ONE batch instead of ~30 sequential round trips (which could
  // outlive the request and leave /api/* hanging forever).
  await db.batch(SCHEMA.map((sql: string) => db.prepare(sql)));
  for (const column of ["image TEXT", "audio TEXT", "updated_at TEXT", "reply_to INTEGER"]) {
    try {
      await db.prepare(`ALTER TABLE messages ADD COLUMN ${column}`).run();
    } catch {
      /* column already exists */
    }
  }
  const cleaned = await db.prepare("SELECT value FROM meta WHERE key = ?").bind("categories_clean_v1").first();
  if (!cleaned) {
    for (const id of LEGACY_SEED_IDS) {
      await db
        .prepare("DELETE FROM categories WHERE id = ? AND NOT EXISTS (SELECT 1 FROM videos WHERE category_id = ?)")
        .bind(id, id)
        .run();
    }
    await db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").bind("categories_clean_v1", iso()).run();
  }
  // Seed battle questions from the bundled bank once, so the battle mode
  // keeps working until the admin replaces them with his own questions.
  const bqSeeded = await db.prepare("SELECT value FROM meta WHERE key = ?").bind("battle_questions_seeded_v1").first();
  if (!bqSeeded) {
    const cnt = (await db.prepare("SELECT COUNT(*) AS n FROM battle_questions").first()) as any;
    if ((cnt?.n ?? 0) === 0 && battleBank.length > 0) {
      await db.batch(
        battleBank.map((q) =>
          db
            .prepare("INSERT OR IGNORE INTO battle_questions (id,q,options,answer,subject,created_at,created_by) VALUES (?,?,?,?,?,?,?)")
            .bind(q.id, q.q, JSON.stringify(q.options), q.answer, q.subject ?? "", iso(), null)
        )
      );
    }
    await db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").bind("battle_questions_seeded_v1", iso()).run();
  }

  // Mark the database as fully set up so later isolates skip all of the above.
  await db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").bind(SCHEMA_MARKER, iso()).run();
}

// A lesson only pays XP after the player reports real, measured play time.
// 95% covers credits/outro, and the elapsed wall-clock guard stops a client
// from simply posting the full duration right after opening the lesson.
const LESSON_MIN_SECONDS = 30;
const LESSON_DONE_RATIO = 0.95;
const LESSON_TIME_RATIO = 0.85;

function watchVerdict(watched: number, duration: number, startedAt: number) {
  const elapsed = Math.max(0, (now() - startedAt) / 1000);
  const percent = duration > 0 ? Math.min(100, Math.round((watched / duration) * 100)) : 0;
  return {
    percent,
    canComplete:
      duration >= LESSON_MIN_SECONDS &&
      watched >= duration * LESSON_DONE_RATIO &&
      elapsed >= watched * LESSON_TIME_RATIO,
  };
}

const now = () => Date.now();
const iso = (ms = Date.now()) => new Date(ms).toISOString();
const dayStr = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const cleanMultiline = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
const colorFor = (id: string) => COLORS[[...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % COLORS.length];
const privateJson = (data: unknown, status = 200) =>
  Response.json(data as any, { status, headers: { "Cache-Control": "private, no-store" } });

async function ensureUser(env: Env, u: AuthUser): Promise<UserRow> {
  const found = (await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(u.sub).first()) as UserRow | null;
  if (found) {
    // Preserve the existing role and user ID. A session without an email claim
    // must not erase the stored address.
    const email = u.email ?? found.email;
      if (!!u.email && found.email !== u.email) {
      await env.DB.prepare("UPDATE users SET email = ? WHERE id = ?").bind(email ?? null, found.id).run();
      return { ...found, email: email ?? null };
    }
    return found;
  }
  const name = clean(u.name, 40) || `O'quvchi-${u.sub.slice(0, 4)}`;
  const role = "student";
  await env.DB.prepare(
    "INSERT INTO users (id,name,email,picture,xp,coins,streak,last_active,role,color,created_at) VALUES (?,?,?,?,0,250,0,NULL,?,?,?)"
  )
    .bind(u.sub, name, u.email ?? null, u.picture ?? null, role, colorFor(u.sub), iso())
    .run();
  return (await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(u.sub).first()) as UserRow;
}

async function touchStreak(env: Env, row: UserRow): Promise<UserRow> {
  const today = dayStr();
  if (row.last_active === today) return row;
  const yesterday = dayStr(-1);
  const streak = row.last_active === yesterday ? row.streak + 1 : 1;
  await env.DB.prepare("UPDATE users SET streak = ?, last_active = ? WHERE id = ?").bind(streak, today, row.id).run();
  return { ...row, streak, last_active: today };
}

function publicUser(u: UserRow) {
  return {
    id: u.id,
    name: u.name,
    picture: u.picture,
    color: u.color,
    xp: u.xp,
    coins: u.coins,
    streak: u.streak,
    role: u.role,
  };
}

async function profilePayload(env: Env, row: UserRow) {
  const today = dayStr();
  const [done, act, claims, battles, answers, watchRows] = await Promise.all([
    env.DB.prepare("SELECT video_id FROM progress WHERE user_id = ?").bind(row.id).all(),
    env.DB.prepare("SELECT kind, value FROM activity WHERE user_id = ? AND day = ?").bind(row.id, today).all(),
    env.DB.prepare("SELECT quest_id FROM claims WHERE user_id = ? AND day = ?").bind(row.id, today).all(),
    env.DB.prepare("SELECT id, a_id, b_id FROM battles WHERE settled = 1 AND (a_id = ? OR b_id = ?)")
      .bind(row.id, row.id)
      .all(),
    env.DB.prepare(
      "SELECT battle_id, user_id, correct FROM battle_answers WHERE battle_id IN (SELECT id FROM battles WHERE settled = 1 AND (a_id = ? OR b_id = ?))"
    )
      .bind(row.id, row.id)
      .all(),
    env.DB.prepare("SELECT video_id, watched, duration FROM lesson_watch WHERE user_id = ?").bind(row.id).all(),
  ]);
  const scoreFor = (battleId: string, userId: string) =>
    (answers.results as { battle_id: string; user_id: string; correct: number }[]).filter(
      (a) => a.battle_id === battleId && a.user_id === userId && a.correct
    ).length;
  let wins = 0;
  for (const b of battles.results as { id: string; a_id: string; b_id: string }[]) {
    const mine = scoreFor(b.id, b.a_id === row.id ? b.a_id : b.b_id);
    const theirs = scoreFor(b.id, b.a_id === row.id ? b.b_id : b.a_id);
    if (mine > theirs) wins += 1;
  }
  const battleRow = { games: (battles.results as unknown[]).length, wins };
  const activity: Record<string, number> = {};
  for (const a of act.results as { kind: string; value: number }[]) activity[a.kind] = a.value;
  const watch: Record<string, { watched: number; duration: number }> = {};
  for (const w of watchRows.results as { video_id: string; watched: number; duration: number }[]) {
    watch[w.video_id] = { watched: Math.round(w.watched), duration: Math.round(w.duration) };
  }
  return {
    // The signed-in owner sees his own verified email here; public payloads
    // (leaderboard, battles) never include it.
    user: { ...publicUser(row), email: row.email },
    lessonsDone: (done.results as { video_id: string }[]).map((r) => r.video_id),
    activity,
    claimed: (claims.results as { quest_id: string }[]).map((r) => r.quest_id),
    battles: (battleRow as { games: number; wins: number }) ?? { games: 0, wins: 0 },
    watch,
    day: today,
  };
}

type SumRow = { kind: string; total: number };

async function profileDetails(env: Env, row: UserRow) {
  const [rankRow, totalRow, doneRows, catRows, videoRows, sumRows, msgRow, battleRows, answerRows, eventRows, onlineRow, bestRow, daysRow] =
    await Promise.all([
      env.DB.prepare("SELECT COUNT(*) + 1 AS n FROM users WHERE xp > ?").bind(row.xp).first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM users").first(),
      env.DB.prepare("SELECT video_id FROM progress WHERE user_id = ?").bind(row.id).all(),
      env.DB.prepare("SELECT id, name, icon, color FROM categories ORDER BY sort, name").all(),
      env.DB.prepare("SELECT id, category_id FROM videos").all(),
      env.DB.prepare("SELECT kind, COALESCE(SUM(value),0) AS total FROM activity WHERE user_id = ? GROUP BY kind")
        .bind(row.id)
        .all(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM messages WHERE user_id = ?").bind(row.id).first(),
      env.DB.prepare("SELECT id, a_id, b_id FROM battles WHERE settled = 1 AND (a_id = ? OR b_id = ?)")
        .bind(row.id, row.id)
        .all(),
      env.DB.prepare(
        "SELECT battle_id, user_id, correct FROM battle_answers WHERE battle_id IN (SELECT id FROM battles WHERE settled = 1 AND (a_id = ? OR b_id = ?))"
      )
        .bind(row.id, row.id)
        .all(),
      env.DB.prepare("SELECT amount, created_at FROM events WHERE user_id = ? ORDER BY created_at DESC LIMIT 12")
        .bind(row.id)
        .all(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM presence WHERE seen_at > ?").bind(now() - 45000).first(),
      env.DB.prepare("SELECT COALESCE(MAX(value),0) AS v FROM activity WHERE user_id = ? AND kind = 'testBest'").bind(row.id).first(),
      env.DB.prepare("SELECT COUNT(DISTINCT day) AS n FROM activity WHERE user_id = ?").bind(row.id).first(),
    ]);

  const sums: Record<string, number> = {};
  for (const s of sumRows.results as SumRow[]) sums[s.kind] = s.total;
  const doneIds = (doneRows.results as { video_id: string }[]).map((r) => r.video_id);
  const videos = videoRows.results as { id: string; category_id: string }[];
  const categories = (catRows.results as { id: string; name: string; icon: string; color: string }[]).map((cat) => {
    const inCat = videos.filter((v) => v.category_id === cat.id);
    return {
      ...cat,
      total: inCat.length,
      done: inCat.filter((v) => doneIds.includes(v.id)).length,
    };
  });

  const answers = answerRows.results as { battle_id: string; user_id: string; correct: number }[];
  const battles = battleRows.results as { id: string; a_id: string; b_id: string }[];
  let wins = 0;
  let draws = 0;
  let losses = 0;
  for (const b of battles) {
    const mine = answers.filter((a) => a.battle_id === b.id && a.user_id === row.id && a.correct).length;
    const other = answers.filter((a) => a.battle_id === b.id && a.user_id !== row.id && a.correct).length;
    if (mine > other) wins += 1;
    else if (mine === other) draws += 1;
    else losses += 1;
  }

  const achievements: string[] = [];
  if (doneIds.length >= 1) achievements.push("first_lesson");
  if (doneIds.length >= 5) achievements.push("five_lessons");
  if ((sums.tests ?? 0) >= 10) achievements.push("ten_tests");
  if (((bestRow as any)?.v ?? 0) >= 100) achievements.push("sniper");
  if (wins >= 1) achievements.push("first_win");
  if ((sums.practice ?? 0) >= 50) achievements.push("practicer");
  if (row.streak >= 7) achievements.push("streak7");
  if (row.xp >= 1000) achievements.push("xp1000");
  if ((sums.ai ?? 0) >= 10) achievements.push("ai_friend");
  if (((rankRow as any)?.n ?? 99) <= 3) achievements.push("podium");

  return {
    user: { ...publicUser(row), email: row.email },
    rank: (rankRow as any)?.n ?? 1,
    totalUsers: (totalRow as any)?.n ?? 1,
    memberSince: row.created_at,
    online: (onlineRow as any)?.n ?? 0,
    activeDays: (daysRow as any)?.n ?? 0,
    lessons: { done: doneIds.length, total: videos.length },
    categories,
    tests: { attempts: sums.tests ?? 0, correct: sums.testCorrect ?? 0, best: (bestRow as any)?.v ?? 0 },
    practice: sums.practice ?? 0,
    aiChats: sums.ai ?? 0,
    messages: (msgRow as any)?.n ?? 0,
    battles: { games: battles.length, wins, draws, losses },
    recentXp: (eventRows.results as { amount: number; created_at: number }[]).map((e) => ({
      amount: e.amount,
      at: e.created_at,
    })),
    achievements,
  };
}

async function award(env: Env, userId: string, xp: number, coins: number) {
  await env.DB.prepare("UPDATE users SET xp = xp + ?, coins = coins + ? WHERE id = ?").bind(xp, coins, userId).run();
  if (xp > 0) await env.DB.prepare("INSERT INTO events (user_id, amount, created_at) VALUES (?,?,?)").bind(userId, xp, now()).run();
}

async function bumpActivity(env: Env, userId: string, kind: string, value: number) {
  await env.DB.prepare(
    "INSERT INTO activity (user_id, day, kind, value) VALUES (?,?,?,?) ON CONFLICT(user_id, day, kind) DO UPDATE SET value = value + excluded.value"
  )
    .bind(userId, dayStr(), kind, value)
    .run();
}

function battleIndex(startedAt: number, duration = 12000, count = 5) {
  const elapsed = Math.max(0, now() - startedAt);
  return Math.min(count, Math.floor(elapsed / duration));
}

// Short countdown so both players see the first question from the start.
const BATTLE_COUNTDOWN_MS = 2500;
const BATTLE_LENGTH_MS = BATTLE_COUNTDOWN_MS + 5 * 12000;

function scoresFrom(results: { q_index: number; correct: number }[]) {
  return results.reduce((n, r) => n + (r.correct ? 1 : 0), 0);
}

async function settleBattle(env: Env, battleId: string) {
  const battle = (await env.DB.prepare("SELECT * FROM battles WHERE id = ?").bind(battleId).first()) as any;
  if (!battle) return;
  const answers = (
    await env.DB.prepare("SELECT user_id, q_index, correct FROM battle_answers WHERE battle_id = ?").bind(battleId).all()
  ).results as { user_id: string; q_index: number; correct: number }[];
  const aScore = scoresFrom(answers.filter((x) => x.user_id === battle.a_id));
  const bScore = scoresFrom(answers.filter((x) => x.user_id === battle.b_id));
  const claim = await env.DB.prepare("UPDATE battles SET settled = 1 WHERE id = ? AND settled = 0").bind(battleId).run();
  if (!claim.meta || claim.meta.changes === 0) return;
  for (const [uid, score, other] of [
    [battle.a_id, aScore, bScore],
    [battle.b_id, bScore, aScore],
  ] as [string, number, number][]) {
    const win = score > other;
    const draw = score === other;
    await award(env, uid, win ? 120 : draw ? 60 : 30, win ? 40 : draw ? 20 : 10);
    await bumpActivity(env, uid, "battle", win ? 1 : 0);
    await bumpActivity(env, uid, "battleGames", 1);
  }
}

const app = new Hono<{ Bindings: Env }>();

app.onError(async (err, c) => {
  try {
    await c.env.DB.prepare(
      "INSERT INTO client_errors (kind, path, detail, status, created_at) VALUES (?,?,?,?,?)"
    )
      .bind(
        "server",
        new URL(c.req.url).pathname.slice(0, 80),
        String((err as Error)?.message ?? err).slice(0, 300),
        500,
        iso()
      )
      .run();
  } catch {
    /* diagnostics must never mask the original failure */
  }
  return privateJson({ error: "Serverda xatolik yuz berdi. Qayta urinib ko'ring." }, 500);
});

app.use("/api/*", async (c, next) => {
  const isWrite = !["GET", "HEAD", "OPTIONS"].includes(c.req.method);
  // Accept the request's own origin as well as the configured one: the app and
  // its API are served from the same origin, but the configured APP_ORIGIN can
  // lag behind the actual host (e.g. previews), which would otherwise block
  // every state-changing request such as sending a chat message.
  const requestOrigin = new URL(c.req.url).origin;
  const origin = c.req.raw.headers.get("Origin");
  const referer = c.req.raw.headers.get("Referer");
  let refererOrigin = "";
  try { refererOrigin = referer ? new URL(referer).origin : ""; } catch { /* reject malformed referrers */ }
  const originOk = origin ? origin === requestOrigin : refererOrigin === requestOrigin;
  if (isWrite && !originOk) {
    return c.json({ error: "So'rov boshqa saytdan yuborilgan" }, 403);
  }
  // Liveness must stay independent of the database, so a cold D1 never makes
  // it look like the site is down.
  if (c.req.path !== "/api/health") await ensureSchema(c.env.DB);
  await next();
  c.header("Cache-Control", "private, no-store");
});

async function requireUser(c: any): Promise<UserRow | null> {
  const sessionUserId = await getSessionUserId(c.req.raw, c.env);
  if (sessionUserId) {
    const row = await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(sessionUserId).first() as UserRow | null;
    if (row) return touchStreak(c.env, row);
  }
  const fu = await resolveUser(c.req.raw, c.env);
  if (!fu) return null;
  return touchStreak(c.env, await ensureUser(c.env, fu));
}


app.get("/api/health", (c) => c.json({ ok: true, at: iso() }));

// New email/password accounts are always students. Existing accounts are not
// claimed by email alone; their IDs and data require an authenticated migration.
app.post("/api/auth/register", async (c) => {
  const rawBody = await c.req.json().catch(() => ({}));
  const body = rawBody && typeof rawBody === "object" ? rawBody as Record<string, unknown> : {};
  const email = normalizeEmail(body.email);
  const password = String(body.password ?? "");
  const name = clean(body.name, 40);
  const invalid = validateCredentials(email, password);
  if (invalid) return privateJson({ error: invalid }, 400);
  const rate = await checkAuthRateLimit(c.req.raw, c.env, "register", 10, 15 * 60 * 1000);
  if (!rate.allowed) return new Response(JSON.stringify({ error: "Juda ko'p urinish bo'ldi. Keyinroq qayta urinib ko'ring." }), { status: 429, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Retry-After": String(rate.retryAfterSeconds) } });
  if (name.length < 2) return privateJson({ error: "Ism kamida 2 ta belgidan iborat bo'lsin." }, 400);
  const existingCredential = await c.env.DB.prepare("SELECT user_id FROM auth_credentials WHERE email = ?").bind(email).first();
  if (existingCredential) return privateJson({ error: "Bu email allaqachon ro'yxatdan o'tgan." }, 409);
  const existingUser = await c.env.DB.prepare("SELECT * FROM users WHERE LOWER(email) = ?").bind(email).first() as UserRow | null;
  if (existingUser) {
    const isOwnerSetup = email === "anasbekotajonov129@gmail.com" &&
      !!c.env.OWNER_SETUP_TOKEN &&
      typeof body.ownerSetupToken === "string" &&
      body.ownerSetupToken.length >= 32 &&
      body.ownerSetupToken === c.env.OWNER_SETUP_TOKEN;
    if (!isOwnerSetup) return privateJson({ error: "Bu email eski hisobga tegishli. Hisobni tiklash kaliti kerak." }, 409);
    const alreadyUsed = await c.env.DB.prepare("SELECT value FROM meta WHERE key = 'owner_setup_used_v1'").first();
    if (alreadyUsed) return privateJson({ error: "Sayt egasi hisobini tiklash kaliti allaqachon ishlatilgan." }, 409);
    const passwordData = await hashPassword(password);
    const createdAt = iso();
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO auth_credentials (user_id,email,password_salt,password_hash,created_at,updated_at) VALUES (?,?,?,?,?,?)").bind(existingUser.id, email, passwordData.salt, passwordData.hash, createdAt, createdAt),
      c.env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?").bind(existingUser.id),
      c.env.DB.prepare("INSERT OR REPLACE INTO meta (key,value) VALUES ('owner_setup_used_v1',?)").bind(createdAt),
    ]);
    const token = await createSession(c.env, existingUser.id);
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Set-Cookie": sessionCookie(token, new URL(c.req.url).protocol === "https:") } });
  }
  const isNewOwnerSetup = email === "anasbekotajonov129@gmail.com" &&
    !!c.env.OWNER_SETUP_TOKEN &&
    typeof body.ownerSetupToken === "string" &&
    body.ownerSetupToken.length >= 32 &&
    body.ownerSetupToken === c.env.OWNER_SETUP_TOKEN;
  if (email === "anasbekotajonov129@gmail.com" && !isNewOwnerSetup) {
    return privateJson({ error: "Sayt egasi hisobini yaratish uchun maxsus tiklash kaliti kerak." }, 403);
  }
  if (isNewOwnerSetup) {
    const alreadyUsed = await c.env.DB.prepare("SELECT value FROM meta WHERE key = 'owner_setup_used_v1'").first();
    if (alreadyUsed) return privateJson({ error: "Sayt egasi hisobini tiklash kaliti allaqachon ishlatilgan." }, 409);
  }
  const passwordData = await hashPassword(password);
  const createdAt = iso();

  // The one-time owner recovery flow remains protected by OWNER_SETUP_TOKEN.
  if (isNewOwnerSetup) {
    const userId = crypto.randomUUID();
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO users (id,name,email,picture,xp,coins,streak,last_active,role,color,created_at) VALUES (?,?,?,NULL,0,250,0,NULL,'admin',?,?)").bind(userId, name, email, colorFor(userId), createdAt),
      c.env.DB.prepare("INSERT INTO auth_credentials (user_id,email,password_salt,password_hash,created_at,updated_at) VALUES (?,?,?,?,?,?)").bind(userId, email, passwordData.salt, passwordData.hash, createdAt, createdAt),
      c.env.DB.prepare("INSERT OR REPLACE INTO meta (key,value) VALUES ('owner_setup_used_v1',?)").bind(createdAt),
    ]);
    const token = await createSession(c.env, userId);
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Set-Cookie": sessionCookie(token, new URL(c.req.url).protocol === "https:") } });
  }

  if (!c.env.RESEND_API_KEY || !c.env.RESEND_FROM_EMAIL) {
    console.warn("Registration email configuration check", {
      hasResendApiKey: Boolean(c.env.RESEND_API_KEY),
      hasResendFromEmail: Boolean(c.env.RESEND_FROM_EMAIL),
    });
    return privateJson({ error: "Email yuborish xizmati sozlanmagan. Keyinroq qayta urinib ko'ring." }, 503);
  }

  const codeBytes = crypto.getRandomValues(new Uint8Array(4));
  const code = String(((codeBytes[0] << 24) | (codeBytes[1] << 16) | (codeBytes[2] << 8) | codeBytes[3]) >>> 0).slice(-6).padStart(6, "0");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email + ":" + code));
  const codeHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const expiresAt = Date.now() + 10 * 60 * 1000;
  await c.env.DB.prepare(
    "INSERT INTO auth_email_verifications (email,name,password_salt,password_hash,code_hash,expires_at,attempts,created_at) VALUES (?,?,?,?,?,?,0,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,password_salt=excluded.password_salt,password_hash=excluded.password_hash,code_hash=excluded.code_hash,expires_at=excluded.expires_at,attempts=0,created_at=excluded.created_at"
  ).bind(email, name, passwordData.salt, passwordData.hash, codeHash, expiresAt, createdAt).run();

  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": "Bearer " + c.env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: c.env.RESEND_FROM_EMAIL,
      to: [email],
      subject: "StudyWithMe — tasdiqlash kodi",
      text: "StudyWithMe hisobingizni tasdiqlash kodi: " + code + ". Kod 10 daqiqa amal qiladi. Uni hech kimga bermang.",
      html: "<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#172033\"><h2>StudyWithMe hisobini tasdiqlash</h2><p>Ro'yxatdan o'tishni yakunlash uchun quyidagi kodni kiriting:</p><div style=\"font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 20px;background:#f3f0ff;border-radius:12px;text-align:center;color:#7657ff\">" + code + "</div><p>Kod 10 daqiqa amal qiladi. Uni hech kimga bermang.</p></div>"
    })
  });
  if (!sent.ok) {
    await c.env.DB.prepare("DELETE FROM auth_email_verifications WHERE email = ?").bind(email).run();
    console.error("Registration email send failed", { status: sent.status });
    return privateJson({ error: "Tasdiqlash kodi yuborilmadi. Email manzilini tekshirib, qayta urinib ko'ring." }, 502);
  }
  return privateJson({ ok: true, verificationRequired: true, message: "Emailingizga 6 xonali tasdiqlash kodi yuborildi. Kod 10 daqiqa amal qiladi." });
});

app.post("/api/auth/verify-email", async (c) => {
  const rate = await checkAuthRateLimit(c.req.raw, c.env, "verify-email", 10, 15 * 60 * 1000);
  if (!rate.allowed) return new Response(JSON.stringify({ error: "Juda ko'p urinish bo'ldi. Keyinroq qayta urinib ko'ring." }), {
    status: 429, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Retry-After": String(rate.retryAfterSeconds) }
  });
  const rawBody = await c.req.json().catch(() => ({}));
  const body = rawBody && typeof rawBody === "object" ? rawBody as Record<string, unknown> : {};
  const email = normalizeEmail(body.email);
  const code = String(body.code ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) {
    return privateJson({ error: "Email yoki 6 xonali kod noto'g'ri." }, 400);
  }
  const pending = await c.env.DB.prepare("SELECT * FROM auth_email_verifications WHERE email = ?").bind(email).first() as any;
  if (!pending || pending.expires_at <= Date.now() || pending.attempts >= 5) {
    if (pending && pending.expires_at <= Date.now()) await c.env.DB.prepare("DELETE FROM auth_email_verifications WHERE email = ?").bind(email).run();
    return privateJson({ error: "Kod noto'g'ri yoki muddati tugagan. Qayta ro'yxatdan o'ting." }, 400);
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email + ":" + code));
  const submittedHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (submittedHash !== pending.code_hash) {
    await c.env.DB.prepare("UPDATE auth_email_verifications SET attempts = attempts + 1 WHERE email = ?").bind(email).run();
    return privateJson({ error: "Tasdiqlash kodi noto'g'ri." }, 400);
  }
  const duplicate = await c.env.DB.prepare("SELECT user_id FROM auth_credentials WHERE email = ?").bind(email).first();
  if (duplicate) {
    await c.env.DB.prepare("DELETE FROM auth_email_verifications WHERE email = ?").bind(email).run();
    return privateJson({ error: "Bu email allaqachon ro'yxatdan o'tgan." }, 409);
  }
  const userId = crypto.randomUUID();
  const createdAt = iso();
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO users (id,name,email,picture,xp,coins,streak,last_active,role,color,created_at) VALUES (?,?,?,NULL,0,250,0,NULL,'student',?,?)").bind(userId, pending.name, email, colorFor(userId), createdAt),
    c.env.DB.prepare("INSERT INTO auth_credentials (user_id,email,password_salt,password_hash,created_at,updated_at) VALUES (?,?,?,?,?,?)").bind(userId, email, pending.password_salt, pending.password_hash, createdAt, createdAt),
    c.env.DB.prepare("DELETE FROM auth_email_verifications WHERE email = ?").bind(email),
  ]);
  const token = await createSession(c.env, userId);
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Set-Cookie": sessionCookie(token, new URL(c.req.url).protocol === "https:") } });
});

app.post("/api/auth/login", async (c) => {
  const rawBody = await c.req.json().catch(() => ({}));
  const body = rawBody && typeof rawBody === "object" ? rawBody as Record<string, unknown> : {};
  const email = normalizeEmail(body.email);
  const password = String(body.password ?? "");
  if (!email || email.length > 254 || !password || password.length > 128) return privateJson({ error: "Email yoki parol noto'g'ri." }, 400);
  const rate = await checkAuthRateLimit(c.req.raw, c.env, "login", 15, 15 * 60 * 1000);
  if (!rate.allowed) return new Response(JSON.stringify({ error: "Juda ko'p urinish bo'ldi. Keyinroq qayta urinib ko'ring." }), { status: 429, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Retry-After": String(rate.retryAfterSeconds) } });
  const credential = await c.env.DB.prepare("SELECT user_id,password_salt,password_hash FROM auth_credentials WHERE email = ?").bind(email).first() as { user_id: string; password_salt: string; password_hash: string } | null;
  const valid = credential ? await verifyPassword(password, credential.password_salt, credential.password_hash) : false;
  if (!valid) return privateJson({ error: "Email yoki parol noto'g'ri." }, 401);
  const token = await createSession(c.env, credential.user_id);
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Set-Cookie": sessionCookie(token, new URL(c.req.url).protocol === "https:") } });
});


// Password reset tokens are random, short-lived, single-use, and only their
// SHA-256 hashes are stored in D1.
function resetToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function resetTokenHash(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

app.post("/api/auth/forgot-password", async (c) => {
  const rate = await checkAuthRateLimit(c.req.raw, c.env, "forgot-password", 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    return new Response(JSON.stringify({ error: "Juda ko'p urinish bo'ldi. Keyinroq qayta urinib ko'ring." }), {
      status: 429, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Retry-After": String(rate.retryAfterSeconds) }
    });
  }

  const rawBody = await c.req.json().catch(() => ({}));
  const body = rawBody && typeof rawBody === "object" ? rawBody as Record<string, unknown> : {};
  const email = normalizeEmail(body.email);
  const genericMessage = "Agar bu email ro'yxatdan o'tgan bo'lsa, parolni tiklash havolasi yuborildi.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return privateJson({ ok: true, message: genericMessage });
  }

  if (!c.env.RESEND_API_KEY || !c.env.RESEND_FROM_EMAIL) {
    // Log only presence flags; never expose secret values in Worker logs.
    console.warn("Password reset email configuration check", {
      hasResendApiKey: Boolean(c.env.RESEND_API_KEY),
      hasResendFromEmail: Boolean(c.env.RESEND_FROM_EMAIL),
    });
    return privateJson({ error: "Email yuborish xizmati hali sozlanmagan." }, 503);
  }
  const credential = await c.env.DB.prepare("SELECT user_id FROM auth_credentials WHERE email = ?").bind(email).first() as { user_id: string } | null;
  if (!credential) return privateJson({ ok: true, message: genericMessage });

  const token = resetToken();
  const tokenHash = await resetTokenHash(token);
  const nowMs = Date.now();
  const expiresAt = nowMs + 30 * 60 * 1000;
  await c.env.DB.prepare("DELETE FROM auth_password_resets WHERE user_id = ? AND used_at IS NULL").bind(credential.user_id).run();
  await c.env.DB.prepare(
    "INSERT INTO auth_password_resets (token_hash,user_id,expires_at,created_at,used_at) VALUES (?,?,?,?,NULL)"
  ).bind(tokenHash, credential.user_id, expiresAt, iso(nowMs)).run();

  const origin = new URL(c.env.APP_ORIGIN).origin;
  const resetUrl = new URL("/reset-password", origin);
  resetUrl.searchParams.set("token", token);
  const escapedUrl = resetUrl.toString().replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const emailResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${c.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: c.env.RESEND_FROM_EMAIL,
      to: [email],
      subject: "StudyWithMe — parolni tiklash",
      text: `StudyWithMe hisobingiz parolini yangilash uchun ushbu havolani oching: ${resetUrl.toString()} . Havola 30 daqiqa amal qiladi. Agar bu so'rovni siz yubormagan bo'lsangiz, xatni e'tiborsiz qoldiring.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#172033"><h2>StudyWithMe parolini tiklash</h2><p>Hisobingiz uchun yangi parol o'rnatish uchun quyidagi tugmani bosing.</p><p><a href="${escapedUrl}" style="display:inline-block;background:#7657ff;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Parolni tiklash</a></p><p>Havola 30 daqiqa amal qiladi. Agar bu so'rovni siz yubormagan bo'lsangiz, xatni e'tiborsiz qoldiring.</p></div>`
    })
  });

  if (!emailResponse.ok) {
    await c.env.DB.prepare("DELETE FROM auth_password_resets WHERE token_hash = ?").bind(tokenHash).run();
    return privateJson({ error: "Email yuborilmadi. Birozdan keyin qayta urinib ko'ring." }, 502);
  }
  return privateJson({ ok: true, message: genericMessage });
});

app.post("/api/auth/reset-password", async (c) => {
  const rate = await checkAuthRateLimit(c.req.raw, c.env, "reset-password", 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return new Response(JSON.stringify({ error: "Juda ko'p urinish bo'ldi. Keyinroq qayta urinib ko'ring." }), {
      status: 429, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Retry-After": String(rate.retryAfterSeconds) }
    });
  }
  const rawBody = await c.req.json().catch(() => ({}));
  const body = rawBody && typeof rawBody === "object" ? rawBody as Record<string, unknown> : {};
  const token = String(body.token ?? "");
  const password = String(body.password ?? "");
  if (!/^[a-f0-9]{64}$/.test(token)) return privateJson({ error: "Tiklash havolasi noto'g'ri yoki muddati o'tgan." }, 400);
  if (password.length < 8 || password.length > 128) return privateJson({ error: "Parol kamida 8 ta belgidan iborat bo'lishi kerak." }, 400);

  const hashed = await hashPassword(password);
  const tokenHash = await resetTokenHash(token);
  const nowMs = Date.now();
  const reset = await c.env.DB.prepare(
    "UPDATE auth_password_resets SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ? RETURNING user_id"
  ).bind(nowMs, tokenHash, nowMs).first() as { user_id: string } | null;
  if (!reset?.user_id) return privateJson({ error: "Tiklash havolasi noto'g'ri yoki muddati o'tgan." }, 400);

  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE auth_credentials SET password_salt = ?, password_hash = ?, updated_at = ? WHERE user_id = ?")
      .bind(hashed.salt, hashed.hash, iso(nowMs), reset.user_id),
    c.env.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(reset.user_id),
    c.env.DB.prepare("DELETE FROM auth_password_resets WHERE user_id = ? AND used_at IS NULL").bind(reset.user_id)
  ]);
  return privateJson({ ok: true, message: "Parolingiz muvaffaqiyatli yangilandi. Endi tizimga kiring." });
});

app.post("/api/auth/logout", async (c) => {
  await revokeSession(c.req.raw, c.env);
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "Set-Cookie": clearSessionCookie(new URL(c.req.url).protocol === "https:") } });
});


// The browser reports a failed request here so a broken screen leaves a trace
// even when the user cannot open the developer tools.
app.post("/api/report", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const detail = cleanMultiline(body.detail, 300);
  if (!detail) return privateJson({ ok: false }, 400);
  await c.env.DB.prepare(
    "INSERT INTO client_errors (kind, path, detail, status, created_at) VALUES (?,?,?,?,?)"
  )
    .bind(
      "client",
      clean(body.path, 80) || "—",
      detail,
      Math.max(0, Math.min(599, Number(body.status) || 0)),
      iso()
    )
    .run();
  return privateJson({ ok: true });
});


app.get("/api/catalog", async (c) => {
  const [cats, vids, total, online] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM categories ORDER BY sort, name").all(),
    c.env.DB.prepare("SELECT * FROM videos ORDER BY sort, created_at DESC").all(),
    c.env.DB.prepare("SELECT COUNT(*) AS n FROM users").first(),
    c.env.DB.prepare("SELECT COUNT(*) AS n FROM presence WHERE seen_at > ?").bind(now() - 45000).first(),
  ]);
  return c.json({
    categories: cats.results,
    videos: vids.results,
    stats: { users: (total as any)?.n ?? 0, online: (online as any)?.n ?? 0 },
  });
});

app.get("/api/rooms", async (c) => {
  const rows = (
    await c.env.DB.prepare("SELECT room, COUNT(*) AS n FROM presence WHERE seen_at > ? GROUP BY room").bind(now() - 45000).all()
  ).results as { room: string; n: number }[];
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.room] = r.n;
  return c.json({ rooms: ROOMS.map((r) => ({ ...r, online: counts[r.id] ?? 0 })) });
});

app.get("/api/leaderboard", async (c) => {
  const period = c.req.query("period") ?? "all";
  const since = period === "week" ? now() - 7 * 86400000 : period === "month" ? now() - 30 * 86400000 : 0;
  let rows: any[];
  if (period === "all") {
    rows = (
      await c.env.DB.prepare("SELECT * FROM users ORDER BY xp DESC LIMIT 50").all()
    ).results as any[];
  } else {
    rows = (
      await c.env.DB.prepare(
        `SELECT u.*, COALESCE(SUM(e.amount),0) AS period_xp FROM users u
         LEFT JOIN events e ON e.user_id = u.id AND e.created_at >= ?
         GROUP BY u.id ORDER BY period_xp DESC, u.xp DESC LIMIT 50`
      )
        .bind(since)
        .all()
    ).results as any[];
  }
  return c.json({
    period,
    rows: rows.map((r) => ({
      ...publicUser(r as UserRow),
      xp: period === "all" ? r.xp : r.period_xp ?? 0,
      totalXp: r.xp,
    })),
  });
});

app.get("/api/me", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  return privateJson(await profilePayload(c.env, me));
});

app.get("/api/users/:id", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const row = (await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(c.req.param("id")).first()) as UserRow | null;
  if (!row) return privateJson({ error: "Foydalanuvchi topilmadi" }, 404);
  const detail = await profileDetails(c.env, row);
  return privateJson(detail);
});

app.get("/api/profile", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const fresh = (await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first()) as UserRow;
  return privateJson(await profileDetails(c.env, fresh));
});

app.post("/api/profile", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const body = await c.req.json().catch(() => ({}));
  const name = clean(body.name, 32) || me.name;
  if (name.length < 2) return privateJson({ error: "Ism juda qisqa" }, 400);
  const color = typeof body.color === "string" && /^#[0-9a-f]{6}$/i.test(body.color) ? body.color : null;
  // Optional custom avatar: a small data URL the user picked themselves.
  // Undefined means "leave as is"; null means "remove the custom picture".
  let picture: string | null | undefined = undefined;
  if (body.picture === null) picture = null;
  else if (typeof body.picture === "string") {
    const p = body.picture.trim();
    if (p === "") picture = null;
    else if (/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/]+=*$/i.test(p) && p.length <= 140000) picture = p;
    else return privateJson({ error: "Rasm formati noto'g'ri yoki juda katta (max 100 KB)" }, 400);
  }
  const sets = ["name = ?"];
  const vals: unknown[] = [name];
  if (color) {
    sets.push("color = ?");
    vals.push(color);
  }
  if (picture !== undefined) {
    sets.push("picture = ?");
    vals.push(picture);
  }
  vals.push(me.id);
  await c.env.DB.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...vals)
    .run();
  const row = (await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first()) as UserRow;
  return privateJson(await profilePayload(c.env, row));
});

// Progress heartbeats: the client reports measured play time, the server caps
// it by real elapsed time and keeps only the highest value.
app.post("/api/progress/watch", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const body = await c.req.json().catch(() => ({}));
  const video = (await c.env.DB.prepare("SELECT id, youtube_id FROM videos WHERE id = ?").bind(String(body.videoId ?? "")).first()) as any;
  if (!video || !video.youtube_id) return privateJson({ error: "Dars topilmadi" }, 404);
  const duration = Math.max(0, Math.min(6 * 3600, Number(body.duration) || 0));
  const reported = Math.max(0, Math.min(6 * 3600, Number(body.watched) || 0));
  if (duration < LESSON_MIN_SECONDS) {
    return privateJson({ error: "Video davomiyligi hali aniqlanmadi" }, 400);
  }
  const existing = (await c.env.DB.prepare(
    "SELECT watched, duration, started_at, updated_at FROM lesson_watch WHERE user_id = ? AND video_id = ?"
  )
    .bind(me.id, video.id)
    .first()) as { watched: number; duration: number; started_at: number; updated_at: number } | null;
  // The first heartbeat arrives a few seconds after playback starts; credit
  // that small already-played part instead of losing it from the clock.
  const startedAt = existing?.started_at ?? now() - Math.min(reported, 15) * 1000;
  const elapsed = Math.max(0, (now() - startedAt) / 1000);
  const duration2 = Math.max(duration, existing?.duration ?? 0);
  // One heartbeat can only add roughly the real time that passed since the
  // previous one, so a single request cannot claim a whole video.
  const sinceUpdate = Math.max(0, (now() - (existing?.updated_at ?? startedAt)) / 1000);
  const maxStep = (existing?.watched ?? 0) + sinceUpdate * 1.15 + 6;
  const watched = Math.min(reported, duration2, elapsed + 5, maxStep);
  const stored = Math.max(existing?.watched ?? 0, watched);
  await c.env.DB.prepare(
    `INSERT INTO lesson_watch (user_id, video_id, watched, duration, started_at, updated_at)
     VALUES (?,?,?,?,?,?)
     ON CONFLICT(user_id, video_id) DO UPDATE SET
       watched = MAX(watched, excluded.watched),
       duration = MAX(duration, excluded.duration),
       updated_at = excluded.updated_at`
  )
    .bind(me.id, video.id, stored, duration2, startedAt, now())
    .run();
  const verdict = watchVerdict(stored, duration2, startedAt);
  return privateJson({ watched: Math.round(stored), duration: Math.round(duration2), ...verdict });
});

app.post("/api/progress", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const body = await c.req.json().catch(() => ({}));
  const video = (await c.env.DB.prepare("SELECT * FROM videos WHERE id = ?").bind(String(body.videoId ?? "")).first()) as any;
  if (!video) return privateJson({ error: "Dars topilmadi" }, 404);
  const already = await c.env.DB.prepare("SELECT 1 AS n FROM progress WHERE user_id = ? AND video_id = ?")
    .bind(me.id, video.id)
    .first();
  if (!already) {
    if (!video.youtube_id) return privateJson({ error: "Bu darsga video biriktirilmagan" }, 400);
    const watch = (await c.env.DB.prepare(
      "SELECT watched, duration, started_at FROM lesson_watch WHERE user_id = ? AND video_id = ?"
    )
      .bind(me.id, video.id)
      .first()) as { watched: number; duration: number; started_at: number } | null;
    if (!watch || !watchVerdict(watch.watched, watch.duration, watch.started_at).canComplete) {
      return privateJson({ error: "XP faqat videoni oxirigacha ko'rganingizdan keyin beriladi" }, 400);
    }
  }
  const res = await c.env.DB.prepare("INSERT OR IGNORE INTO progress (user_id, video_id, created_at) VALUES (?,?,?)")
    .bind(me.id, video.id, iso())
    .run();
  let gained = 0;
  if (res.meta && res.meta.changes > 0) {
    gained = Number(video.xp) || 50;
    await award(c.env, me.id, gained, Math.round(gained / 3));
    await bumpActivity(c.env, me.id, "lessons", 1);
  }
  const row = (await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first()) as UserRow;
  return privateJson({ gained, ...(await profilePayload(c.env, row)) });
});

app.post("/api/activity", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const body = await c.req.json().catch(() => ({}));
  const kind = String(body.kind ?? "");
  const todayRows = (
    await c.env.DB.prepare("SELECT kind, value FROM activity WHERE user_id = ? AND day = ?").bind(me.id, dayStr()).all()
  ).results as { kind: string; value: number }[];
  const today = (k: string) => todayRows.find((r) => r.kind === k)?.value ?? 0;
  let gained = 0;
  let coins = 0;
  if (kind === "test") {
    if (today("tests") >= 40) return privateJson({ error: "Bugungi test limiti tugadi — ertaga davom eting" }, 429);
    const total = Math.max(1, Math.min(50, Number(body.total) || 1));
    const correct = Math.max(0, Math.min(total, Number(body.correct) || 0));
    gained = correct * 20;
    coins = correct * 5;
    await bumpActivity(c.env, me.id, "tests", 1);
    await bumpActivity(c.env, me.id, "testCorrect", correct);
    const pct = Math.round((correct / total) * 100);
    await c.env.DB.prepare(
      "INSERT INTO activity (user_id, day, kind, value) VALUES (?,?,?,?) ON CONFLICT(user_id, day, kind) DO UPDATE SET value = MAX(value, excluded.value)"
    )
      .bind(me.id, dayStr(), "testBest", pct)
      .run();
  } else if (kind === "practice") {
    const remaining = Math.max(0, 600 - today("practice"));
    if (remaining <= 0) return privateJson({ error: "Bugungi mashq limiti tugadi — ertaga davom eting" }, 429);
    const correct = Math.min(remaining, Math.max(0, Math.min(80, Number(body.correct) || 0)));
    gained = correct * 8;
    coins = correct * 2;
    if (correct > 0) await bumpActivity(c.env, me.id, "practice", correct);
  } else if (kind === "ai") {
    if (today("ai") >= 60) return privateJson({ error: "Bugungi AI suhbat limiti tugadi" }, 429);
    gained = 5;
    await bumpActivity(c.env, me.id, "ai", 1);
  } else {
    return privateJson({ error: "Noma'lum amal" }, 400);
  }
  await award(c.env, me.id, gained, coins);
  const row = (await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first()) as UserRow;
  return privateJson({ gained, ...(await profilePayload(c.env, row)) });
});

// ---------------- AI tutor ----------------

// The owner's Freebuff API key lives in Sites -> Secrets. It is only read here,
// on the server, and never reaches the browser.
const TUTOR_MODEL = "gemini-3.8-flash";
const TUTOR_DAILY_LIMIT = 60;

const TUTOR_SYSTEM = `Sen "StudyWithMe" o'quv platformasining AI ustozisan. O'zbekiston maktab va abituriyent o'quvchilariga dars berasan.

Qoidalar:
- Har doim o'zbek tilida (lotin yozuvida) javob ber.
- Savolga to'g'ridan-to'g'ri va to'liq javob ber: avval qisqa aniq javob, keyin zarur bo'lsa izoh.
- Matematika, fizika, kimyo masalalarini qadam-baqadam yech, har qadamda nima qilinayotganini yoz va oxirgi javobni aniq ajratib ko'rsat.
- Formulalarni oddiy matnda yoz (masalan: S = v * t, x = (-b ± √D) / 2a).
- Faktlarni o'ylab topma. Ishonching komil bo'lmasa, buni ochiq ayt va qanday tekshirish mumkinligini ayt.
- Savol noaniq bo'lsa, bitta aniqlashtiruvchi savol ber, lekin baribir foydali umumiy javobni ham ber.
- Javob 250 so'zdan oshmasin, ortiqcha suv va takrorlardan qoch. Misollar va eslab qolish usullaridan foydalan.
- O'quvchini rag'batlantir, lekin javobni to'g'ri va aniq berishni birinchi o'ringa qo'y.`;

app.post("/api/tutor", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const key = (c.env as Env & { OPENAI_API_KEY?: string }).OPENAI_API_KEY;
  if (!key) return privateJson({ error: "AI ustoz hali sozlanmagan" }, 503);
  const used = (await c.env.DB.prepare(
    "SELECT value FROM activity WHERE user_id = ? AND day = ? AND kind = 'ai'"
  )
    .bind(me.id, dayStr())
    .first()) as { value: number } | null;
  if ((used?.value ?? 0) >= TUTOR_DAILY_LIMIT) {
    return privateJson({ error: "Bugungi AI suhbat limiti tugadi — ertaga davom eting" }, 429);
  }
  const body = await c.req.json().catch(() => ({}));
  const question = cleanMultiline(body.question, 1200);
  if (!question) return privateJson({ error: "Savol bo'sh" }, 400);
  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const messages = [
    { role: "system", content: TUTOR_SYSTEM },
    ...history
      .map((m: any) => ({
        role: m?.role === "ai" ? "assistant" : "user",
        content: cleanMultiline(m?.text, 1200),
      }))
      .filter((m: { content: string }) => !!m.content),
    { role: "user", content: question },
  ];
  let res: Response;
  try {
    res = await fetch("https://freebuff.com/api/v1/paid/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: TUTOR_MODEL, messages, max_tokens: 900, temperature: 0.4 }),
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    return privateJson({ error: "AI ustoz bilan aloqa uzildi" }, 502);
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    return privateJson({ error: "AI ustoz javob bera olmadi. Qayta urinib ko'ring." }, 502);
  }
  const data = (await res.json().catch(() => null)) as any;
  const answer = String(data?.choices?.[0]?.message?.content ?? "").trim();
  if (!answer) return privateJson({ error: "AI ustoz javob bera olmadi" }, 502);
  return privateJson({ answer });
});

app.post("/api/quests/claim", async (c) => {  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const body = await c.req.json().catch(() => ({}));
  const id = String(body.id ?? "");
  const quest = QUESTS[id];
  if (!quest) return privateJson({ error: "Vazifa topilmadi" }, 404);
  const row = (await c.env.DB.prepare("SELECT value FROM activity WHERE user_id = ? AND day = ? AND kind = ?").bind(me.id, dayStr(), quest.key).first()) as { value: number } | null;
  if ((row?.value ?? 0) < quest.target) return privateJson({ error: "Vazifa hali bajarilmagan" }, 400);
  const res = await c.env.DB.prepare("INSERT OR IGNORE INTO claims (user_id, day, quest_id) VALUES (?,?,?)").bind(me.id, dayStr(), id).run();
  if (res.meta && res.meta.changes > 0) await award(c.env, me.id, quest.reward, Math.round(quest.reward / 2));
  const fresh = (await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(me.id).first()) as UserRow;
  return privateJson(await profilePayload(c.env, fresh));
});

app.get("/api/rooms/:room/reactions", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const room = c.req.param("room");
  if (!ROOMS.some((r) => r.id === room)) return privateJson({ error: "Xona topilmadi" }, 404);
  const ids = (c.req.query("ids") ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(0, 100);
  if (!ids.length) return privateJson({ reactions: {} });
  const placeholders = ids.map(() => "?").join(",");
  const rrows = (
    await c.env.DB.prepare(`SELECT message_id, emoji, user_id FROM message_reactions WHERE message_id IN (${placeholders})`)
      .bind(...ids)
      .all()
  ).results as { message_id: number; emoji: string; user_id: string }[];
  const grouped: Record<number, Record<string, { count: number; mine: boolean }>> = {};
  for (const r of rrows) {
    grouped[r.message_id] ??= {};
    grouped[r.message_id][r.emoji] ??= { count: 0, mine: false };
    grouped[r.message_id][r.emoji].count += 1;
    if (r.user_id === me.id) grouped[r.message_id][r.emoji].mine = true;
  }
  const reactions: Record<string, { emoji: string; count: number; mine: boolean }[]> = {};
  for (const id of ids) {
    const g = grouped[id] ?? {};
    reactions[String(id)] = Object.entries(g).map(([emoji, v]) => ({ emoji, count: v.count, mine: v.mine }));
  }
  return privateJson({ reactions });
});

app.get("/api/rooms/:room/messages", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const room = c.req.param("room");
  if (!ROOMS.some((r) => r.id === room)) return privateJson({ error: "Xona topilmadi" }, 404);
  await c.env.DB.prepare(
    "INSERT INTO presence (user_id, room, seen_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET room = excluded.room, seen_at = excluded.seen_at"
  )
    .bind(me.id, room, now())
    .run();
  const after = Math.max(0, Number(c.req.query("after")) || 0);
  const rows = (
    await c.env.DB.prepare(
      `SELECT m.id, m.room, m.text, m.image, m.created_at, m.updated_at, m.user_id, u.name, u.color, u.picture,
              m.reply_to, rm.text AS reply_text, ru.name AS reply_name, ru.color AS reply_color, ru.picture AS reply_picture
       FROM messages m JOIN users u ON u.id = m.user_id
       LEFT JOIN messages rm ON rm.id = m.reply_to
       LEFT JOIN users ru ON ru.id = rm.user_id
       WHERE m.room = ? AND m.id > ? ORDER BY m.id DESC LIMIT 80`
    )
      .bind(room, after)
      .all()
  ).results as any[];
  const ids = rows.map((m) => m.id);
  const reactionMap: Record<number, { emoji: string; count: number; mine: boolean }[]> = {};
  if (ids.length) {
    const placeholders = ids.map(() => "?").join(",");
    const rrows = (
      await c.env.DB.prepare(
        `SELECT message_id, emoji, user_id FROM message_reactions WHERE message_id IN (${placeholders})`
      )
        .bind(...ids)
        .all()
    ).results as any[];
    const grouped: Record<number, Record<string, { count: number; mine: boolean }>> = {};
    for (const r of rrows) {
      grouped[r.message_id] ??= {};
      grouped[r.message_id][r.emoji] ??= { count: 0, mine: false };
      grouped[r.message_id][r.emoji].count += 1;
      if (r.user_id === me.id) grouped[r.message_id][r.emoji].mine = true;
    }
    for (const id of ids) {
      const g = grouped[id] ?? {};
      reactionMap[id] = Object.entries(g).map(([emoji, v]) => ({ emoji, count: v.count, mine: v.mine }));
    }
  }
  const online = (await c.env.DB.prepare("SELECT COUNT(*) AS n FROM presence WHERE room = ? AND seen_at > ?").bind(room, now() - 45000).first()) as any;
  return privateJson({
    messages: rows.reverse().map((m) => ({
      id: m.id,
      room: m.room,
      text: m.text,
      image: m.image ?? null,
      createdAt: m.created_at,
      updatedAt: m.updated_at ?? null,
      replyTo: m.reply_to ?? null,
      reply: m.reply_to
        ? {
            user: { name: m.reply_name ?? "?", color: m.reply_color ?? "#7c5cff", picture: m.reply_picture ?? null },
            text: m.reply_text ?? "",
          }
        : null,
      user: { id: m.user_id, name: m.name, color: m.color, picture: m.picture },
      reactions: reactionMap[m.id] ?? [],
    })),
    online: online?.n ?? 0,
    me: me.id,
  });
});

app.post("/api/rooms/:room/messages", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const room = c.req.param("room");
  if (!ROOMS.some((r) => r.id === room)) return privateJson({ error: "Xona topilmadi" }, 404);
  const body = await c.req.json().catch(() => ({}));
  const text = cleanMultiline(body.text, 500);
  const replyTo = Number.isFinite(Number(body.replyTo)) && Number(body.replyTo) > 0 ? Number(body.replyTo) : null;
  let image: string | null = null;
  if (typeof body.image === "string" && body.image.trim()) {
    const img = body.image.trim();
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(img) || img.length > 280000) {
      return privateJson({ error: "Rasm formati noto'g'ri yoki juda katta" }, 400);
    }
    image = img;
  }
  if (!text && !image) return privateJson({ error: "Xabar bo'sh" }, 400);
  const recent = (await c.env.DB.prepare("SELECT created_at FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 1").bind(me.id).first()) as any;
  if (recent && now() - Date.parse(recent.created_at) < 700) return privateJson({ error: "Biroz sekinroq yozing" }, 429);
  const res = await c.env.DB.prepare("INSERT INTO messages (room, user_id, text, image, created_at, reply_to) VALUES (?,?,?,?,?,?)")
    .bind(room, me.id, text, image, iso(), replyTo)
    .run();
  await c.env.DB.prepare(
    "INSERT INTO presence (user_id, room, seen_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET room = excluded.room, seen_at = excluded.seen_at"
  )
    .bind(me.id, room, now())
    .run();
  return privateJson({ ok: true, id: res.meta?.last_row_id });
});

app.post("/api/rooms/:room/messages/:id/react", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const id = Number(c.req.param("id"));
  if (!Number.isFinite(id)) return privateJson({ error: "Xabar topilmadi" }, 400);
  const body = await c.req.json().catch(() => ({}));
  const emoji = String(body.emoji ?? "").trim().slice(0, 8);
  if (!emoji) return privateJson({ error: "Emoji bo'sh" }, 400);
  const existing = (await c.env.DB.prepare(
    "SELECT emoji FROM message_reactions WHERE message_id = ? AND user_id = ?"
  )
    .bind(id, me.id)
    .first()) as { emoji: string } | null;
  if (existing?.emoji === emoji) {
    await c.env.DB.prepare("DELETE FROM message_reactions WHERE message_id = ? AND user_id = ?").bind(id, me.id).run();
  } else {
    await c.env.DB.prepare(
      "INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (?,?,?) ON CONFLICT(message_id, user_id) DO UPDATE SET emoji = excluded.emoji"
    )
      .bind(id, me.id, emoji)
      .run();
  }
  return privateJson({ ok: true });
});

app.put("/api/rooms/:room/messages/:id", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const id = Number(c.req.param("id"));
  if (!Number.isFinite(id)) return privateJson({ error: "Xabar topilmadi" }, 400);
  const row = (await c.env.DB.prepare("SELECT user_id FROM messages WHERE id = ?").bind(id).first()) as { user_id: string } | null;
  if (!row) return privateJson({ error: "Xabar topilmadi" }, 404);
  if (row.user_id !== me.id) return privateJson({ error: "Faqat o'z xabaringizni tahrirlashingiz mumkin" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const text = cleanMultiline(body.text, 500);
  await c.env.DB.prepare("UPDATE messages SET text = ?, updated_at = ? WHERE id = ?").bind(text, iso(), id).run();
  return privateJson({ ok: true });
});

app.delete("/api/rooms/:room/messages/:id", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const id = Number(c.req.param("id"));
  if (!Number.isFinite(id)) return privateJson({ error: "Xabar topilmadi" }, 400);
  const row = (await c.env.DB.prepare("SELECT user_id FROM messages WHERE id = ?").bind(id).first()) as { user_id: string } | null;
  if (!row) return privateJson({ error: "Xabar topilmadi" }, 404);
  if (row.user_id !== me.id && me.role !== "admin") return privateJson({ error: "Ruxsat yo'q" }, 403);
  await c.env.DB.prepare("DELETE FROM messages WHERE id = ?").bind(id).run();
  await c.env.DB.prepare("DELETE FROM message_reactions WHERE message_id = ?").bind(id).run();
  return privateJson({ ok: true });
});

app.post("/api/presence", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const body = await c.req.json().catch(() => ({}));
  const room = ROOMS.some((r) => r.id === body.room) ? String(body.room) : "umumiy";
  await c.env.DB.prepare(
    "INSERT INTO presence (user_id, room, seen_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET room = excluded.room, seen_at = excluded.seen_at"
  )
    .bind(me.id, room, now())
    .run();
  return privateJson({ ok: true });
});

app.get("/api/battle/online", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const rows = (
    await c.env.DB.prepare(
      `SELECT u.id, u.name, u.picture, u.color, u.xp, u.streak, u.role FROM presence p
       JOIN users u ON u.id = p.user_id WHERE p.seen_at > ? AND u.id <> ? ORDER BY p.seen_at DESC LIMIT 20`
    )
      .bind(now() - 45000, me.id)
      .all()
  ).results;
  return privateJson({ players: rows.map((r: any) => publicUser(r)) });
});

app.post("/api/battle/join", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const active = (await c.env.DB.prepare(
    "SELECT id FROM battles WHERE settled = 0 AND (a_id = ? OR b_id = ?) AND started_at > ? ORDER BY started_at DESC LIMIT 1"
  )
    .bind(me.id, me.id, now() - BATTLE_LENGTH_MS)
    .first()) as any;
  if (active) return privateJson({ status: "matched", battleId: active.id });
  await c.env.DB.prepare("DELETE FROM battle_queue WHERE joined_at < ?").bind(now() - 30000).run();
  const opponent = (await c.env.DB.prepare(
    "SELECT user_id FROM battle_queue WHERE user_id <> ? ORDER BY joined_at LIMIT 1"
  )
    .bind(me.id)
    .first()) as any;
  if (!opponent) {
    await c.env.DB.prepare("INSERT OR REPLACE INTO battle_queue (user_id, joined_at) VALUES (?,?)").bind(me.id, now()).run();
    return privateJson({ status: "waiting" });
  }
  await c.env.DB.prepare("DELETE FROM battle_queue WHERE user_id IN (?,?)").bind(opponent.user_id, me.id).run();
  const bqRows = (await c.env.DB.prepare("SELECT id FROM battle_questions").all()).results as { id: string }[];
  const ids = bqRows.map((r) => r.id);
  const shuffled = [...ids].sort(() => Math.random() - 0.5).slice(0, Math.min(5, ids.length));
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO battles (id, a_id, b_id, questions, started_at, settled) VALUES (?,?,?,?,?,0)")
    .bind(id, opponent.user_id, me.id, JSON.stringify(shuffled), now() + BATTLE_COUNTDOWN_MS)
    .run();
  return privateJson({ status: "matched", battleId: id });
});

app.post("/api/battle/leave", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  await c.env.DB.prepare("DELETE FROM battle_queue WHERE user_id = ?").bind(me.id).run();
  return privateJson({ ok: true });
});

async function battleState(env: Env, battleId: string, me: UserRow) {
  const b = (await env.DB.prepare("SELECT * FROM battles WHERE id = ? AND (a_id = ? OR b_id = ?)").bind(battleId, me.id, me.id).first()) as any;
  if (!b) return null;
  const ids: string[] = JSON.parse(b.questions);
  const index = battleIndex(b.started_at);
  if (index >= 5) await settleBattle(env, b.id);
  const answers = (
    await env.DB.prepare("SELECT user_id, q_index, correct, choice FROM battle_answers WHERE battle_id = ?").bind(b.id).all()
  ).results as { user_id: string; q_index: number; correct: number; choice: number }[];
  const aScore = scoresFrom(answers.filter((x) => x.user_id === b.a_id));
  const bScore = scoresFrom(answers.filter((x) => x.user_id === b.b_id));
  const [aUser, bUser] = await Promise.all([
    env.DB.prepare("SELECT id,name,picture,color,xp FROM users WHERE id = ?").bind(b.a_id).first(),
    env.DB.prepare("SELECT id,name,picture,color,xp FROM users WHERE id = ?").bind(b.b_id).first(),
  ]);
  const bq = (await env.DB.prepare("SELECT id, q, options FROM battle_questions WHERE id = ?").bind(ids[index]).first()) as { id: string; q: string; options: string } | null;
  const current = index < 5 && bq ? { id: bq.id, q: bq.q, options: JSON.parse(bq.options), subject: "" } : undefined;
  const myAnswer = current
    ? answers.find((x) => x.user_id === me.id && x.q_index === index)
    : undefined;
  return {
    id: b.id,
    index,
    total: 5,
    question: current ? { id: current.id, q: current.q, options: current.options, subject: current.subject } : null,
    deadline: b.started_at + (index + 1) * 12000,
    answered: myAnswer ? myAnswer.choice : null,
    scores: {
      a: { id: b.a_id, score: aScore, user: aUser ? publicUser(aUser as UserRow) : null },
      b: { id: b.b_id, score: bScore, user: bUser ? publicUser(bUser as UserRow) : null },
    },
    me: me.id,
    finished: index >= 5,
  };
}

app.get("/api/battle/state", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const id = c.req.query("battleId") ?? "";
  const state = await battleState(c.env, id, me);
  if (!state) return privateJson({ error: "Bellashuv topilmadi" }, 404);
  return privateJson(state);
});

app.post("/api/battle/answer", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const body = await c.req.json().catch(() => ({}));
  const id = String(body.battleId ?? "");
  const b = (await c.env.DB.prepare("SELECT * FROM battles WHERE id = ? AND (a_id = ? OR b_id = ?)").bind(id, me.id, me.id).first()) as any;
  if (!b) return privateJson({ error: "Bellashuv topilmadi" }, 404);
  const index = battleIndex(b.started_at);
  if (index >= 5) {
    await settleBattle(c.env, id);
    return privateJson({ error: "Bellashuv tugagan" }, 409);
  }
  if (Number(body.index) !== index) return privateJson({ error: "Savol vaqti o'tdi" }, 409);
  const ids: string[] = JSON.parse(b.questions);
  const bqRow = (await c.env.DB.prepare("SELECT answer FROM battle_questions WHERE id = ?").bind(ids[index]).first()) as { answer: number } | null;
  const choice = Math.max(-1, Math.min(3, Number(body.choice)));
  const correct = bqRow && choice === bqRow.answer ? 1 : 0;
  await c.env.DB.prepare(
    "INSERT OR IGNORE INTO battle_answers (battle_id, user_id, q_index, choice, correct, at) VALUES (?,?,?,?,?,?)"
  )
    .bind(id, me.id, index, choice, correct, now())
    .run();
  if (index === 4) await settleBattle(c.env, id);
  const state = await battleState(c.env, id, me);
  return privateJson(state);
});

// ---------------- Admin (owner email only) ----------------

async function requireAdmin(c: any): Promise<UserRow | null> {
  const me = await requireUser(c);
  // Only the server-side role is checked; new signups can never set this field.
  if (!me || me.role !== "admin") return null;
  return me;
}

app.get("/api/admin/overview", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const [users, cats, vids, msgs, recent] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM users ORDER BY xp DESC LIMIT 200").all(),
    c.env.DB.prepare("SELECT * FROM categories ORDER BY sort, name").all(),
    c.env.DB.prepare("SELECT * FROM videos ORDER BY created_at DESC").all(),
    c.env.DB.prepare("SELECT COUNT(*) AS n FROM messages").first(),
    c.env.DB.prepare(
      `SELECT m.id, m.room, m.text, m.created_at, m.user_id, u.name, u.color
       FROM messages m JOIN users u ON u.id = m.user_id ORDER BY m.id DESC LIMIT 40`
    ).all(),
  ]);
  return privateJson({
    users: (users.results as UserRow[]).map((u) => ({ ...publicUser(u), joined: u.created_at })),
    categories: cats.results,
    videos: vids.results,
    totalMessages: (msgs as any)?.n ?? 0,
    recentMessages: (recent.results as any[]).map((m) => ({
      id: m.id,
      room: m.room,
      text: m.text,
      createdAt: m.created_at,
      user: { id: m.user_id, name: m.name, color: m.color },
    })),
  });
});

app.post("/api/admin/categories", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const name = clean(body.name, 40);
  if (!name) return privateJson({ error: "Nom kerak" }, 400);
  const id = clean(body.id, 30).replace(/[^a-z0-9_-]/gi, "") || crypto.randomUUID().slice(0, 8);
  const sort = (await c.env.DB.prepare("SELECT COALESCE(MAX(sort),0) + 1 AS s FROM categories").first()) as any;
  await c.env.DB.prepare("INSERT INTO categories (id,name,icon,color,sort) VALUES (?,?,?,?,?)")
    .bind(id, name, clean(body.icon, 4) || "📚", clean(body.color, 9) || "#7c5cff", sort?.s ?? 1)
    .run();
  return privateJson({ ok: true, id });
});

app.put("/api/admin/categories/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  await c.env.DB.prepare("UPDATE categories SET name = COALESCE(?,name), icon = COALESCE(?,icon), color = COALESCE(?,color) WHERE id = ?")
    .bind(clean(body.name, 40) || null, clean(body.icon, 4) || null, clean(body.color, 9) || null, c.req.param("id"))
    .run();
  return privateJson({ ok: true });
});

app.delete("/api/admin/categories/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const id = c.req.param("id");
  const used = (await c.env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE category_id = ?").bind(id).first()) as any;
  if ((used?.n ?? 0) > 0) return privateJson({ error: "Avval bu kategoriyadagi videolarni o'chiring" }, 400);
  await c.env.DB.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
  return privateJson({ ok: true });
});

function videoFromBody(body: any) {
  const yt = String(body.youtube_id ?? "").trim();
  const parsed = yt.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,20})/);
  return {
    category_id: clean(body.category_id, 30),
    title: clean(body.title, 90),
    description: cleanMultiline(body.description, 600),
    youtube_id: parsed ? parsed[1] : yt.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20),
    minutes: Math.max(1, Math.min(600, Number(body.minutes) || 10)),
    xp: Math.max(10, Math.min(500, Number(body.xp) || 50)),
  };
}

app.post("/api/admin/videos", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const v = videoFromBody(body);
  if (!v.title || !v.category_id) return privateJson({ error: "Kategoriya va nom kerak" }, 400);
  const cat = await c.env.DB.prepare("SELECT id FROM categories WHERE id = ?").bind(v.category_id).first();
  if (!cat) return privateJson({ error: "Kategoriya topilmadi" }, 400);
  const id = crypto.randomUUID();
  const sort = (await c.env.DB.prepare("SELECT COALESCE(MAX(sort),0) + 1 AS s FROM videos").first()) as any;
  await c.env.DB.prepare(
    "INSERT INTO videos (id,category_id,title,description,youtube_id,minutes,xp,sort,created_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)"
  )
    .bind(id, v.category_id, v.title, v.description, v.youtube_id, v.minutes, v.xp, sort?.s ?? 1, iso(), me.id)
    .run();
  return privateJson({ ok: true, id });
});

app.put("/api/admin/videos/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const v = videoFromBody(body);
  await c.env.DB.prepare(
    "UPDATE videos SET category_id = ?, title = ?, description = ?, youtube_id = ?, minutes = ?, xp = ? WHERE id = ?"
  )
    .bind(v.category_id, v.title, v.description, v.youtube_id, v.minutes, v.xp, c.req.param("id"))
    .run();
  return privateJson({ ok: true });
});

app.delete("/api/admin/videos/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const id = c.req.param("id");
  await c.env.DB.prepare("DELETE FROM progress WHERE video_id = ?").bind(id).run();
  await c.env.DB.prepare("DELETE FROM lesson_watch WHERE video_id = ?").bind(id).run();
  await c.env.DB.prepare("DELETE FROM videos WHERE id = ?").bind(id).run();
  return privateJson({ ok: true });
});

app.delete("/api/admin/messages/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const id = Number(c.req.param("id"));
  if (!Number.isFinite(id)) return privateJson({ error: "Xabar topilmadi" }, 404);
  await c.env.DB.prepare("DELETE FROM messages WHERE id = ?").bind(id).run();
  return privateJson({ ok: true });
});

app.post("/api/admin/role", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  return privateJson({ error: "Admin huquqi faqat egasi kaliti orqali beriladi" }, 403);
});

app.get("/api/tests", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const rows = (await c.env.DB.prepare("SELECT id, title, description, category_id, created_at FROM tests ORDER BY created_at DESC").all()).results;
  return privateJson({ tests: rows });
});

app.get("/api/tests/:id", async (c) => {
  const me = await requireUser(c);
  if (!me) return privateJson({ error: "Avval tizimga kiring" }, 401);
  const row = (await c.env.DB.prepare("SELECT * FROM tests WHERE id = ?").bind(c.req.param("id")).first()) as any;
  if (!row) return privateJson({ error: "Test topilmadi" }, 404);
  return privateJson({ test: { ...row, questions: JSON.parse(row.questions || "[]") } });
});

// ---------------- Admin: tests & battle questions ----------------

app.get("/api/admin/tests", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const rows = (await c.env.DB.prepare("SELECT * FROM tests ORDER BY created_at DESC").all()).results;
  return privateJson({ tests: rows.map((r: any) => ({ ...r, questions: JSON.parse(r.questions || "[]") })) });
});

app.post("/api/admin/tests", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const title = clean(body.title, 90);
  if (!title) return privateJson({ error: "Test nomi kerak" }, 400);
  const questions = Array.isArray(body.questions) ? body.questions : [];
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO tests (id,title,description,category_id,questions,created_at,created_by) VALUES (?,?,?,?,?,?,?)")
    .bind(id, title, cleanMultiline(body.description, 600), clean(body.category_id, 30) || null, JSON.stringify(questions), iso(), me.id)
    .run();
  return privateJson({ ok: true, id });
});

app.put("/api/admin/tests/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const title = clean(body.title, 90);
  const questions = Array.isArray(body.questions) ? body.questions : [];
  await c.env.DB.prepare("UPDATE tests SET title = ?, description = ?, category_id = ?, questions = ? WHERE id = ?")
    .bind(title || "", cleanMultiline(body.description, 600), clean(body.category_id, 30) || null, JSON.stringify(questions), c.req.param("id"))
    .run();
  return privateJson({ ok: true });
});

app.delete("/api/admin/tests/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  await c.env.DB.prepare("DELETE FROM tests WHERE id = ?").bind(c.req.param("id")).run();
  return privateJson({ ok: true });
});

app.get("/api/admin/battle-questions", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const rows = (await c.env.DB.prepare("SELECT * FROM battle_questions ORDER BY created_at DESC").all()).results;
  return privateJson({ questions: rows.map((r: any) => ({ ...r, options: JSON.parse(r.options || "[]") })) });
});

app.post("/api/admin/battle-questions", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const q = cleanMultiline(body.q, 300);
  if (!q) return privateJson({ error: "Savol kerak" }, 400);
  const options = Array.isArray(body.options) ? body.options.map((o: any) => clean(o, 120)) : [];
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO battle_questions (id,q,options,answer,subject,created_at,created_by) VALUES (?,?,?,?,?,?,?)")
    .bind(id, q, JSON.stringify(options), Math.max(0, Math.min(3, Number(body.answer) || 0)), clean(body.subject, 30), iso(), me.id)
    .run();
  return privateJson({ ok: true, id });
});

app.put("/api/admin/battle-questions/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  const body = await c.req.json().catch(() => ({}));
  const q = cleanMultiline(body.q, 300);
  const options = Array.isArray(body.options) ? body.options.map((o: any) => clean(o, 120)) : [];
  await c.env.DB.prepare("UPDATE battle_questions SET q = ?, options = ?, answer = ?, subject = ? WHERE id = ?")
    .bind(q, JSON.stringify(options), Math.max(0, Math.min(3, Number(body.answer) || 0)), clean(body.subject, 30), c.req.param("id"))
    .run();
  return privateJson({ ok: true });
});

app.delete("/api/admin/battle-questions/:id", async (c) => {
  const me = await requireAdmin(c);
  if (!me) return privateJson({ error: "Admin huquqi kerak" }, 403);
  await c.env.DB.prepare("DELETE FROM battle_questions WHERE id = ?").bind(c.req.param("id")).run();
  return privateJson({ ok: true });
});

app.all("/api/*", (c) => c.json({ error: "API yo'li topilmadi" }, 404));

async function buildApp(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) return app.fetch(request, env);
  // Serve the SPA entry point for the password-reset deep link so React can read its token query.
  if (url.pathname === "/reset-password") {
    return env.ASSETS.fetch(new Request(new URL("/", url.origin), request));
  }
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const response = await buildApp(request, env);
    // Some mobile networks break HTTP/3 (ERR_QUIC_PROTOCOL_ERROR). Tell the
    // browser to drop its cached QUIC route and keep using HTTP/2/TCP.
    const headers = new Headers(response.headers);
    headers.set("Alt-Svc", "clear");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};
