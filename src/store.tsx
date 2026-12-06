import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  claimQuestApi,
  completeVideo,
  getCatalog,
  getMe,
  recordActivity,
  saveWatch,
  updateName,
  updateProfileColor,
  type Category,
  type MePayload,
  type Profile,
  type Video,
} from "./api";

type LevelInfo = {
  level: number;
  into: number;
  need: number;
  percent: number;
  title: string;
};

type Toast = { id: number; text: string; icon: string };

export type State = {
  name: string;
  xp: number;
  coins: number;
  streak: number;
  lessonsDone: string[];
  tests: { correct: number; total: number; at: number }[];
  progress: Record<string, number>;
  watch: Record<string, { watched: number; duration: number }>;
  claimed: string[];
  wins: number;
  battles: number;
  practiceCorrect: number;
  bestSprint: number;
};

const emptyState: State = {
  name: "",
  xp: 0,
  coins: 0,
  streak: 0,
  lessonsDone: [],
  tests: [],
  progress: {},
  watch: {},
  claimed: [],
  wins: 0,
  battles: 0,
  practiceCorrect: 0,
  bestSprint: 0,
};

export const LEVEL_TITLES = [
  "Boshlovchi",
  "Izlanuvchi",
  "Bilimdon",
  "Talaba",
  "Ustoz",
  "Afsona",
];

export function levelInfo(xp: number): LevelInfo {
  const step = 400;
  const level = Math.floor(xp / step) + 1;
  const into = xp % step;
  return {
    level,
    into,
    need: step,
    percent: Math.round((into / step) * 100),
    title: LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 5))],
  };
}

const LOCAL_KEY = "studywithme.local.v2";

type Local = { tests: State["tests"]; bestSprint: number };

function loadLocal(): Local {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return { tests: [], bestSprint: 0 };
    const parsed = JSON.parse(raw) as Partial<Local>;
    return { tests: parsed.tests ?? [], bestSprint: parsed.bestSprint ?? 0 };
  } catch {
    return { tests: [], bestSprint: 0 };
  }
}

type Ctx = {
  state: State;
  profile: Profile | null;
  categories: Category[];
  videos: Video[];
  stats: { users: number; online: number };
  loading: boolean;
  signedOut: boolean;
  loadError: string | null;
  toasts: Toast[];
  completeLesson: (videoId: string, watched?: number, duration?: number) => Promise<void>;
  recordTest: (correct: number, total: number) => Promise<void>;
  recordPractice: (correct: number) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  claimQuest: (id: string) => Promise<void>;
  saveSprint: (score: number) => void;
  bump: (key: string) => void;
  setName: (name: string) => Promise<void>;
  setColor: (color: string) => Promise<void>;
  notify: (text: string, icon?: string) => void;
};

const StoreCtx = createContext<Ctx | null>(null);

function applyPayload(p: MePayload, prev: State): State {
  return {
    ...prev,
    name: p.user.name,
    xp: p.user.xp,
    coins: p.user.coins,
    streak: p.user.streak,
    lessonsDone: p.lessonsDone,
    progress: p.activity ?? {},
    watch: p.watch ?? {},
    claimed: p.claimed ?? [],
    wins: p.battles?.wins ?? 0,
    battles: p.battles?.games ?? 0,
    practiceCorrect: p.activity?.practice ?? 0,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const local = useRef<Local>(loadLocal());
  const [state, setState] = useState<State>(() => ({ ...emptyState, ...local.current }));
  const [profile, setProfile] = useState<Profile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [stats, setStats] = useState({ users: 0, online: 0 });
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(1);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(local.current));
    } catch {
      /* storage unavailable */
    }
  }, [state.bestSprint, state.tests]);

  const notify = useCallback((text: string, icon = "✨") => {
    const id = idRef.current++;
    setToasts((t) => [...t, { id, text, icon }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  const merge = useCallback((payload: MePayload) => {
    setProfile(payload.user);
    setState((s) => applyPayload(payload, s));
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const payload = await getMe();
      setSignedOut(false);
      setLoadError(null);
      merge(payload);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        setSignedOut(true);
        setProfile(null);
        setLoadError(null);
      } else {
        // Never show an empty signed-in shell: keep the real reason on screen
        // so the visitor can retry (or report it) instead of guessing.
        setLoadError((err as Error).message || "Serverga ulanib bo'lmadi");
      }
    } finally {
      setLoading(false);
    }
  }, [merge]);

  const refreshCatalog = useCallback(async () => {
    try {
      const catalog = await getCatalog();
      setCategories(catalog.categories);
      setVideos(catalog.videos);
      setStats(catalog.stats);
    } catch {
      /* keep previous catalog */
    }
  }, []);

  useEffect(() => {
    refreshProfile();
    refreshCatalog();
  }, [refreshProfile, refreshCatalog]);

  // Keep XP, streak and online counters fresh while the site is open.
  useEffect(() => {
    const t = window.setInterval(() => refreshProfile(), 30000);
    return () => window.clearInterval(t);
  }, [refreshProfile]);

  useEffect(() => {
    const t = window.setInterval(() => refreshCatalog(), 45000);
    return () => window.clearInterval(t);
  }, [refreshCatalog]);

  const completeLesson = useCallback(
    async (videoId: string, watched?: number, duration?: number) => {
      try {
        if (watched !== undefined && duration !== undefined && duration > 0) {
          await saveWatch(videoId, Math.round(watched), Math.round(duration));
        }
        const res = await completeVideo(videoId);
        merge(res);
        notify(res.gained > 0 ? `Dars yakunlandi · +${res.gained} XP` : "Bu dars allaqachon yakunlangan", res.gained > 0 ? "🎓" : "ℹ️");
      } catch (err) {
        notify((err as Error).message, "⚠️");
      }
    },
    [merge, notify]
  );

  const recordTest = useCallback(
    async (correct: number, total: number) => {
      const entry = { correct, total, at: Date.now() };
      local.current = { ...local.current, tests: [entry, ...local.current.tests].slice(0, 20) };
      setState((s) => ({ ...s, tests: local.current.tests }));
      try {
        const res = await recordActivity("test", { correct, total });
        merge(res);
        notify(`Test yakunlandi · +${res.gained} XP`, "✅");
      } catch (err) {
        notify((err as Error).message, "⚠️");
      }
    },
    [merge, notify]
  );

  const recordPractice = useCallback(
    async (correct: number) => {
      if (correct <= 0) return;
      try {
        const res = await recordActivity("practice", { correct });
        merge(res);
      } catch (err) {
        notify((err as Error).message, "⚠️");
      }
    },
    [merge, notify]
  );

  const saveSprint = useCallback((score: number) => {
    if (score <= local.current.bestSprint) return;
    local.current = { ...local.current, bestSprint: score };
    setState((s) => ({ ...s, bestSprint: score }));
  }, []);

  const bump = useCallback((key: string) => {
    setState((s) => ({ ...s, progress: { ...s.progress, [key]: (s.progress[key] ?? 0) + 1 } }));
    if (key === "ai") {
      recordActivity("ai").then(merge).catch(() => undefined);
    }
  }, [merge]);

  const claimQuest = useCallback(
    async (id: string) => {
      try {
        const res = await claimQuestApi(id);
        merge(res);
        notify("Vazifa mukofoti olindi", "🏆");
      } catch (err) {
        notify((err as Error).message, "⚠️");
      }
    },
    [merge, notify]
  );

  const setName = useCallback(
    async (name: string) => {
      try {
        const res = await updateName(name);
        merge(res);
        notify("Ism yangilandi", "✏️");
      } catch (err) {
        notify((err as Error).message, "⚠️");
      }
    },
    [merge, notify]
  );

  const setColor = useCallback(
    async (color: string) => {
      try {
        const res = await updateProfileColor(color);
        merge(res);
        notify("Avatar rangi yangilandi", "🎨");
      } catch (err) {
        notify((err as Error).message, "⚠️");
      }
    },
    [merge, notify]
  );

  const value = useMemo(
    () => ({
      state,
      profile,
      categories,
      videos,
      stats,
      loading,
      signedOut,
      loadError,
      toasts,
      completeLesson,
      recordTest,
      recordPractice,
      refreshProfile,
      refreshCatalog,
      claimQuest,
      saveSprint,
      bump,
      setName,
      setColor,
      notify,
    }),
    [
      state,
      profile,
      categories,
      videos,
      stats,
      loading,
      signedOut,
      loadError,
      toasts,
      completeLesson,
      recordTest,
      recordPractice,
      refreshProfile,
      refreshCatalog,
      claimQuest,
      saveSprint,
      bump,
      setName,
      setColor,
      notify,
    ]
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
