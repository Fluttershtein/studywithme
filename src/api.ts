export type ApiError = Error & { status: number };

export type Profile = {
  id: string;
  name: string;
  picture: string | null;
  color: string;
  xp: number;
  coins: number;
  streak: number;
  role: "admin" | "student";
  email?: string | null;
};

export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  sort: number;
};

export type Video = {
  id: string;
  category_id: string;
  title: string;
  description: string;
  youtube_id: string;
  minutes: number;
  xp: number;
  sort: number;
  created_at: string;
  created_by: string | null;
};

export type MePayload = {
  user: Profile;
  lessonsDone: string[];
  activity: Record<string, number>;
  claimed: string[];
  battles: { games: number; wins: number };
  watch: Record<string, { watched: number; duration: number }>;
  day: string;
};

/** Pulls the 11-character video code out of any paste format. */
export function youtubeId(input: string | null | undefined): string {
  const raw = String(input ?? "").trim();
  if (!raw) return "";
  const match = raw.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{6,20})/);
  if (match) return match[1];
  return /^[A-Za-z0-9_-]{6,20}$/.test(raw) ? raw : "";
}

export type CatalogPayload = {
  categories: Category[];
  videos: Video[];
  stats: { users: number; online: number };
};

export type LeaderRow = Profile & { totalXp: number };

export type RoomInfo = {
  id: string;
  name: string;
  topic: string;
  color: string;
  online: number;
};

export type ChatMessage = {
  id: number;
  room: string;
  text: string;
  image: string | null;
  createdAt: string;
  updatedAt: string | null;
  replyTo: number | null;
  reply: { user: { name: string; color: string; picture: string | null }; text: string } | null;
  user: { id: string; name: string; color: string; picture: string | null };
  reactions: { emoji: string; count: number; mine: boolean }[];
};

export type TestQuestion = {
  q: string;
  options: string[];
  answer: number;
  explain?: string;
};

export type Test = {
  id: string;
  title: string;
  description: string;
  category_id: string | null;
  questions: TestQuestion[];
  created_at: string;
};

export type BattlePlayer = { id: string; name: string; picture: string | null; color: string; xp: number; streak: number };

export type BattleState = {
  id: string;
  index: number;
  total: number;
  question: { id: string; q: string; options: string[]; subject: string } | null;
  deadline: number;
  answered: number | null;
  scores: {
    a: { id: string; score: number; user: BattlePlayer | null };
    b: { id: string; score: number; user: BattlePlayer | null };
  };
  me: string;
  finished: boolean;
};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: "same-origin",
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    const failure = new Error("Serverga ulanib bo'lmadi") as ApiError;
    failure.status = 0;
    reportClientError(path, err);
    throw failure;
  }
  if (!res.ok) {
    let message = "Xatolik yuz berdi";
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* not json */
    }
    const err = new Error(message) as ApiError;
    err.status = res.status;
    if (res.status >= 500 || res.status === 0) reportClientError(path, err);
    throw err;
  }
  return res.json() as Promise<T>;
}

// Best-effort trace of a broken screen, so the server can report what failed.
function reportClientError(path: string, err: unknown) {
  try {
    void fetch("/api/report", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, status: (err as ApiError)?.status ?? 0, detail: String(err) }),
    }).catch(() => undefined);
  } catch {
    /* reporting must never break the app */
  }
}

export type TutorAnswer = { answer: string };

/** Real AI answer from the server (needs the owner's API key). */
export const askAiTutor = (question: string, history: { role: "ai" | "user"; text: string }[]) =>
  api<TutorAnswer>("/api/tutor", { method: "POST", body: JSON.stringify({ question, history }) });

export const getMe = () => api<MePayload>("/api/me");

export const getUserPublic = (id: string) =>
  api<ProfileDetail>(`/api/users/${encodeURIComponent(id)}`);
export const getCatalog = () => api<CatalogPayload>("/api/catalog");
export const getRooms = () => api<{ rooms: RoomInfo[] }>("/api/rooms");
export const getLeaderboard = (period: "week" | "month" | "all") =>
  api<{ period: string; rows: LeaderRow[] }>(`/api/leaderboard?period=${period}`);

export const updateName = (name: string) =>
  api<MePayload>("/api/profile", { method: "POST", body: JSON.stringify({ name }) });

export const updateProfileColor = (color: string) =>
  api<MePayload>("/api/profile", { method: "POST", body: JSON.stringify({ color }) });

export const updateProfilePicture = (picture: string | null) =>
  api<MePayload>("/api/profile", { method: "POST", body: JSON.stringify({ picture }) });

export type ProfileDetail = {
  user: Profile;
  rank: number;
  totalUsers: number;
  memberSince: string;
  online: number;
  activeDays: number;
  lessons: { done: number; total: number };
  categories: { id: string; name: string; icon: string; color: string; total: number; done: number }[];
  tests: { attempts: number; correct: number; best: number };
  practice: number;
  aiChats: number;
  messages: number;
  battles: { games: number; wins: number; draws: number; losses: number };
  recentXp: { amount: number; at: number }[];
  achievements: string[];
};

export const getProfileDetail = () => api<ProfileDetail>("/api/profile");

export type WatchState = {
  watched: number;
  duration: number;
  percent: number;
  canComplete: boolean;
};

/** Reports how many seconds of the lesson were actually played. */
export const saveWatch = (videoId: string, watched: number, duration: number) =>
  api<WatchState>("/api/progress/watch", { method: "POST", body: JSON.stringify({ videoId, watched, duration }) });

export const completeVideo = (videoId: string) =>
  api<MePayload & { gained: number }>("/api/progress", { method: "POST", body: JSON.stringify({ videoId }) });

export const recordActivity = (kind: "test" | "practice" | "ai", data: { correct?: number; total?: number } = {}) =>
  api<MePayload & { gained: number }>("/api/activity", { method: "POST", body: JSON.stringify({ kind, ...data }) });

export const claimQuestApi = (id: string) =>
  api<MePayload>("/api/quests/claim", { method: "POST", body: JSON.stringify({ id }) });

export const getMessages = (room: string, after = 0) =>
  api<{ messages: ChatMessage[]; online: number; me: string }>(`/api/rooms/${room}/messages?after=${after}`);

export const getReactions = (room: string, ids: number[]) =>
  api<{ reactions: Record<string, ChatMessage["reactions"]> }>(`/api/rooms/${room}/reactions?ids=${ids.join(",")}`);

export const getTests = () => api<{ tests: Test[] }>("/api/tests");
export const getTest = (id: string) => api<{ test: Test }>(`/api/tests/${id}`);

export const sendMessage = (room: string, text: string, image?: string | null, replyTo?: number | null) =>
  api<{ ok: true; id: number }>(`/api/rooms/${room}/messages`, { method: "POST", body: JSON.stringify({ text, image, replyTo: replyTo ?? null }) });

export const editMessage = (room: string, id: number, text: string) =>
  api<{ ok: true }>(`/api/rooms/${room}/messages/${id}`, { method: "PUT", body: JSON.stringify({ text }) });

export const deleteMessage = (room: string, id: number) =>
  api<{ ok: true }>(`/api/rooms/${room}/messages/${id}`, { method: "DELETE" });

export const reactMessage = (room: string, id: number, emoji: string) =>
  api<{ ok: true }>(`/api/rooms/${room}/messages/${id}/react`, { method: "POST", body: JSON.stringify({ emoji }) });

export const pingPresence = (room: string) =>
  api<{ ok: true }>("/api/presence", { method: "POST", body: JSON.stringify({ room }) });

export const getOnlinePlayers = () => api<{ players: BattlePlayer[] }>("/api/battle/online");

export const joinBattle = () =>
  api<{ status: "waiting" | "matched"; battleId?: string }>("/api/battle/join", { method: "POST", body: "{}" });

export const leaveBattle = () => api<{ ok: true }>("/api/battle/leave", { method: "POST", body: "{}" });

export const getBattleState = (battleId: string) =>
  api<BattleState>(`/api/battle/state?battleId=${encodeURIComponent(battleId)}`);

export const answerBattle = (battleId: string, index: number, choice: number) =>
  api<BattleState>("/api/battle/answer", { method: "POST", body: JSON.stringify({ battleId, index, choice }) });

// ---- admin ----
export type AdminMessage = {
  id: number;
  room: string;
  text: string;
  createdAt: string;
  user: { id: string; name: string; color: string };
};

export type AdminOverview = {
  users: (Profile & { joined?: string })[];
  categories: Category[];
  videos: Video[];
  totalMessages: number;
  recentMessages: AdminMessage[];
};

export const adminOverview = () => api<AdminOverview>("/api/admin/overview");

export const adminCreateCategory = (data: { name: string; icon: string; color: string }) =>
  api<{ ok: true; id: string }>("/api/admin/categories", { method: "POST", body: JSON.stringify(data) });

export const adminUpdateCategory = (id: string, data: { name: string; icon: string; color: string }) =>
  api<{ ok: true }>(`/api/admin/categories/${id}`, { method: "PUT", body: JSON.stringify(data) });

export const adminDeleteCategory = (id: string) =>
  api<{ ok: true }>(`/api/admin/categories/${id}`, { method: "DELETE" });

export type VideoInput = {
  category_id: string;
  title: string;
  description: string;
  youtube_id: string;
  minutes: number;
  xp: number;
};

export const adminCreateVideo = (data: VideoInput) =>
  api<{ ok: true; id: string }>("/api/admin/videos", { method: "POST", body: JSON.stringify(data) });

export const adminUpdateVideo = (id: string, data: VideoInput) =>
  api<{ ok: true }>(`/api/admin/videos/${id}`, { method: "PUT", body: JSON.stringify(data) });

export const adminDeleteVideo = (id: string) =>
  api<{ ok: true }>(`/api/admin/videos/${id}`, { method: "DELETE" });

export const adminDeleteMessage = (id: number) =>
  api<{ ok: true }>(`/api/admin/messages/${id}`, { method: "DELETE" });

// ---- admin tests ----
export type AdminTest = {
  id: string;
  title: string;
  description: string;
  category_id: string | null;
  questions: TestQuestion[];
  created_at: string;
};

export const adminGetTests = () => api<{ tests: AdminTest[] }>("/api/admin/tests");
export const adminCreateTest = (data: { title: string; description: string; category_id?: string | null; questions: TestQuestion[] }) =>
  api<{ ok: true; id: string }>("/api/admin/tests", { method: "POST", body: JSON.stringify(data) });
export const adminUpdateTest = (id: string, data: { title: string; description: string; category_id?: string | null; questions: TestQuestion[] }) =>
  api<{ ok: true }>(`/api/admin/tests/${id}`, { method: "PUT", body: JSON.stringify(data) });
export const adminDeleteTest = (id: string) => api<{ ok: true }>(`/api/admin/tests/${id}`, { method: "DELETE" });

// ---- admin battle questions ----
export type AdminBattleQuestion = {
  id: string;
  q: string;
  options: string[];
  answer: number;
  subject: string;
  created_at: string;
};

export const adminGetBattleQuestions = () => api<{ questions: AdminBattleQuestion[] }>("/api/admin/battle-questions");
export const adminCreateBattleQuestion = (data: { q: string; options: string[]; answer: number; subject?: string }) =>
  api<{ ok: true; id: string }>("/api/admin/battle-questions", { method: "POST", body: JSON.stringify(data) });
export const adminUpdateBattleQuestion = (id: string, data: { q: string; options: string[]; answer: number; subject?: string }) =>
  api<{ ok: true }>(`/api/admin/battle-questions/${id}`, { method: "PUT", body: JSON.stringify(data) });
export const adminDeleteBattleQuestion = (id: string) => api<{ ok: true }>(`/api/admin/battle-questions/${id}`, { method: "DELETE" });
