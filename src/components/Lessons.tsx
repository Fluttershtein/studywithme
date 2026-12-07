import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { saveWatch, type Category, type Video } from "../api";
import { useStore } from "../store";
import { Icon } from "./Icons";

import { VideoThumb } from "./VideoThumb";
import { Bar } from "./ui";

const gradient = (color: string) => `linear-gradient(135deg, ${color}, ${color}55)`;

export default function Lessons() {
  const { state, categories, videos, profile } = useStore();
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<Video | null>(null);

  const catOf = (v: Video) => categories.find((c) => c.id === v.category_id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videos.filter((v) => {
      const okCat = category === "all" || v.category_id === category;
      const okQuery =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        (catOf(v)?.name ?? "").toLowerCase().includes(q);
      return okCat && okQuery;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos, categories, category, query]);

  if (active) {
    return (
      <Player
        key={active.id}
        video={active}
        onBack={() => setActive(null)}
        onSelect={(v) => setActive(v)}
      />
    );
  }

  const doneCount = videos.filter((v) => state.lessonsDone.includes(v.id)).length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Video darsliklar</h1>
          <p className="muted">
            {videos.length} dars · {categories.length} kategoriya · {doneCount} ta yakunlangan
          </p>
        </div>
        <div className="search">
          <Icon name="search" size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Dars yoki mavzu qidirish..."
          />
        </div>
      </div>

      <div className="chips">
        <button className={`chip ${category === "all" ? "active" : ""}`} onClick={() => setCategory("all")}>
          Barchasi
        </button>
        {categories.map((c) => (
          <button key={c.id} className={`chip ${category === c.id ? "active" : ""}`} onClick={() => setCategory(c.id)}>
            {c.icon} {c.name}
          </button>
        ))}
      </div>

      {videos.length === 0 ? (
        <div className="card empty-state">
          <span className="big-emoji">🎬</span>
          <h2>Hali video qo'shilmagan</h2>
          <p className="muted">
            {profile?.role === "admin"
              ? "Admin panel orqali birinchi darsni qo'shing — qopqoq rasmi va video darhol hamma uchun ko'rinadi."
              : "Ustozlar tez orada birinchi darslarni joylashadi. Kutib turing!"}
          </p>
        </div>
      ) : (
        <div className="course-grid">
          {filtered.map((v) => {
            const cat = catOf(v);
            const done = state.lessonsDone.includes(v.id);
            return (
              <button key={v.id} className="course-card" onClick={() => setActive(v)}>
                {v.youtube_id ? (
                  <div className="course-art">
                    <VideoThumb id={v.youtube_id} alt={v.title} />
                    <span className="course-tag">{done ? "✓ Yakunlangan" : `${v.minutes} daq`}</span>
                    <span className="course-play">
                      <span>
                        <Icon name="play" size={20} />
                      </span>
                    </span>
                  </div>
                ) : (
                  <div className="course-art course-art-empty" style={{ background: gradient(cat?.color ?? "#7c5cff") }}>
                    <span>{cat?.icon ?? "📚"}</span>
                    <span className="course-tag">video yo'q</span>
                  </div>
                )}
                <div className="course-body">
                  <span className="subject-badge" style={{ color: cat?.color ?? "#7c5cff" }}>
                    {cat?.name ?? "Fan"}
                  </span>
                  <h3>{v.title}</h3>
                  <p className="muted small">{v.description || "Video dars"}</p>
                  <div className="course-meta">
                    <span>
                      <Icon name="bolt" size={13} /> +{v.xp} XP
                    </span>
                    <span>
                      <Icon name="clock" size={13} /> {v.minutes} daq
                    </span>
                    <span>
                      <Icon name="play" size={13} /> {v.youtube_id ? "Video dars" : "tez orada"}
                    </span>
                  </div>
                  {done && <Bar value={100} tone={cat?.color} />}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 && videos.length > 0 && (
        <p className="muted center mt">Bu filtr bo'yicha dars topilmadi.</p>
      )}

      <div className="card live-note">
        <Icon name="users" size={18} />
        <div>
          <strong>Darslar serverda saqlanadi</strong>
          <p className="muted small">
            Admin yangi video qo'shsa yoki tahrirlasa, u barcha o'quvchilarda avtomatik ko'rinadi. XP faqat
            videoni oxirigacha ko'rganingizdan keyin beriladi.
          </p>
        </div>
      </div>
    </div>
  );
}

function Player({
  video,
  onBack,
  onSelect,
}: {
  video: Video;
  onBack: () => void;
  onSelect: (video: Video) => void;
}) {
  const { state, categories, videos, completeLesson } = useStore();
  const cat = categories.find((c) => c.id === video.category_id) as Category | undefined;
  const siblings = videos.filter((v) => v.category_id === video.category_id);
  const done = state.lessonsDone.includes(video.id);
  const saved = state.watch[video.id];
  const initialPercent = saved && saved.duration > 0 ? Math.min(100, Math.round((saved.watched / saved.duration) * 100)) : 0;
  const [watch, setWatch] = useState({ watched: saved?.watched ?? 0, duration: saved?.duration ?? 0 });

  const onProgress = useCallback((next: { watched: number; duration: number }) => {
    setWatch((prev) =>
      Math.abs(prev.watched - next.watched) < 0.5 && Math.abs(prev.duration - next.duration) < 0.5 ? prev : next
    );
  }, []);

  const pct = watch.duration > 0 ? Math.min(100, Math.round((watch.watched / watch.duration) * 100)) : initialPercent;
  const canComplete = pct >= 95;

  return (
    <div className="page">
      <button className="link-btn back" onClick={onBack}>
        <Icon name="arrow-left" size={16} /> Darslarga qaytish
      </button>

      <div className="player-grid">
        <div>
          <div className="card player video-card">
            {video.youtube_id ? (
              <LessonVideo key={video.id} video={video} initial={saved} onProgress={onProgress} />
            ) : (
              <div className="player-screen" style={{ background: gradient(cat?.color ?? "#7c5cff") }}>
                <span className="player-emoji">{cat?.icon ?? "🎬"}</span>
                <div className="player-caption">
                  Bu darsga video biriktirilmagan. Admin paneldan video havolasini qo'shing.
                </div>
              </div>
            )}
          </div>

          <div className="card lesson-info">
            <div className="row between wrap gap">
              <div>
                <span className="muted small">
                  {cat?.name ?? "Fan"} · {video.minutes} daqiqa
                </span>
                <h2>{video.title}</h2>
              </div>
              <button
                className={`btn ${done ? "ghost" : "primary"}`}
                disabled={!done && !canComplete}
                title={canComplete || done ? undefined : "XP olish uchun videoni oxirigacha ko'ring"}
                onClick={() => void completeLesson(video.id, watch.watched, watch.duration)}
              >
                <Icon name={done ? "check" : canComplete ? "check" : "lock"} size={17} />{" "}
                {done ? "Yakunlangan" : canComplete ? `Yakunlash · +${video.xp} XP` : `${pct}% ko'rildi`}
              </button>
            </div>

            {video.youtube_id && !done && (
              <div className="watch-meter">
                <div className="watch-bar">
                  <span style={{ width: `${pct}%` }} />
                </div>
                <span className="muted small">
                  {canComplete
                    ? "Video to'liq ko'rildi — endi darsni yakunlab XP olishingiz mumkin."
                    : `XP uchun videoni oxirigacha ko'ring. Ko'rilgan: ${pct}% (kamida 95% kerak).`}
                </span>
              </div>
            )}

            <p className="muted">{video.description || "Ushbu dars mavzusi bo'yicha to'liq video darslik."}</p>
          </div>
        </div>

        <aside className="card playlist">
          <h3>{cat?.name ?? "Kategoriya"} darslari</h3>
          <div className="playlist-list">
            {siblings.map((v, i) => {
              const isDone = state.lessonsDone.includes(v.id);
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`playlist-item ${v.id === video.id ? "active" : ""} ${isDone ? "done" : ""}`}
                  onClick={() => onSelect(v)}
                >
                  <span className="pl-num">{isDone ? <Icon name="check" size={14} /> : i + 1}</span>
                  <span>
                    <strong>{v.title}</strong>
                    <span className="muted tiny">
                      {v.minutes} daq · +{v.xp} XP
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}

type YTPlayerInstance = {
  getPlayerState?: () => number;
  getDuration?: () => number;
  getCurrentTime?: () => number;
  playVideo?: () => void;
  pauseVideo?: () => void;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  setVolume?: (v: number) => void;
  getVolume?: () => number;
  seekTo?: (s: number, allowSeekAhead?: boolean) => void;
  destroy?: () => void;
};

type YTNamespace = {
  Player: new (el: HTMLElement, options: Record<string, unknown>) => YTPlayerInstance;
};

let ytPromise: Promise<YTNamespace> | null = null;

function loadPlayerApi(): Promise<YTNamespace> {
  if (ytPromise) return ytPromise;
  ytPromise = new Promise((resolve, reject) => {
    const w = window as unknown as { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void };
    if (w.YT?.Player) return resolve(w.YT);
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (w.YT?.Player) resolve(w.YT);
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => reject(new Error("player unavailable"));
    document.head.appendChild(tag);
    window.setTimeout(() => {
      if (w.YT?.Player) resolve(w.YT);
    }, 12000);
  });
  return ytPromise;
}

function formatPlayerTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function LessonVideo({
  video,
  initial,
  onProgress,
}: {
  video: Video;
  initial?: { watched: number; duration: number };
  onProgress: (next: { watched: number; duration: number }) => void;
}) {
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(initial?.watched ?? 0);
  const [videoDuration, setVideoDuration] = useState(initial?.duration ?? 0);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const holder = useRef<HTMLDivElement | null>(null);
  const player = useRef<YTPlayerInstance | null>(null);
  // Real seconds watched on this lesson, as stored by the server.
  const watchedRef = useRef(initial?.watched ?? 0);
  const durationRef = useRef(initial?.duration ?? 0);
  const tickRef = useRef(Date.now());
  const startPercent = initial && initial.duration > 0 ? Math.min(100, Math.round((initial.watched / initial.duration) * 100)) : 0;

  const flush = useCallback(() => {
    const duration = Math.round(durationRef.current);
    if (!duration) return;
    void saveWatch(video.id, Math.round(watchedRef.current), duration).catch(() => undefined);
  }, [video.id]);

  useEffect(() => {
    onProgress({ watched: watchedRef.current, duration: durationRef.current });
  }, [onProgress]);

  useEffect(() => {
    if (!started) return;
    let dead = false;

    loadPlayerApi()
      .then((YT) => {
        if (dead || !holder.current) return;
        player.current = new YT.Player(holder.current, {
          videoId: video.youtube_id,
          playerVars: {
            autoplay: 1,
            rel: 0,
            modestbranding: 1,
            showinfo: 0,
            iv_load_policy: 3,
            playsinline: 1,
            fs: 0,
            controls: 0,
            disablekb: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event: { target: YTPlayerInstance }) => {
              if (dead) return;
              const duration = event.target.getDuration?.() ?? 0;
              if (duration > 0) {
                durationRef.current = duration;
                setVideoDuration(duration);
                const resumeAt = Math.min(initial?.watched ?? 0, duration);
                if (resumeAt > 3) {
                  event.target.seekTo?.(resumeAt, true);
                  setCurrentTime(resumeAt);
                }
                tickRef.current = Date.now();
                onProgress({ watched: watchedRef.current, duration });
              }
            },
            onStateChange: (event: { data: number }) => {
              if (event.data === 1) setPlaying(true);
              if (event.data === 2) setPlaying(false);
              if (event.data === 0) {
                setPlaying(false);
                watchedRef.current = durationRef.current || watchedRef.current;
                onProgress({ watched: watchedRef.current, duration: durationRef.current });
                flush();
              }
              if (event.data === 2) flush();
            },
          },
        });
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });

    const tick = window.setInterval(() => {
      const current = player.current;
      if (!current || typeof current.getPlayerState !== "function") return;
      const duration = current.getDuration?.() ?? 0;
      if (duration > 0 && Math.abs(duration - durationRef.current) > 0.5) {
        durationRef.current = duration;
        setVideoDuration(duration);
      }
      const position = current.getCurrentTime?.() ?? 0;
      setCurrentTime(position);

      const at = Date.now();
      const delta = Math.max(0, Math.min(2.5, (at - tickRef.current) / 1000));
      tickRef.current = at;

      // Only real, visible playback counts. Seeking or leaving the tab adds
      // nothing, so a lesson cannot be skipped through.
      if (document.visibilityState !== "hidden" && current.getPlayerState?.() === 1) {
        const cap = durationRef.current > 0 ? durationRef.current : Number.POSITIVE_INFINITY;
        watchedRef.current = Math.min(cap, watchedRef.current + delta);
      }
      onProgress({ watched: watchedRef.current, duration: durationRef.current });
    }, 1000);

    const beat = window.setInterval(flush, 10000);

    return () => {
      dead = true;
      window.clearInterval(tick);
      window.clearInterval(beat);
      flush();
      try {
        player.current?.destroy?.();
      } catch {
        /* already gone */
      }
      player.current = null;
    };
  }, [started, video.id, video.youtube_id, flush, onProgress]);

  if (!started) {
    return (
      <button type="button" className="video-poster" onClick={() => setStarted(true)} aria-label="Videoni boshlash">
        <VideoThumb id={video.youtube_id} alt={video.title} big />
        <span className="video-poster-shade" />
        <span className="video-poster-play">
          <span>
            <Icon name="play" size={28} />
          </span>
        </span>
        {startPercent > 0 && (
          <span className="video-resume">
            {startPercent >= 95 ? "Qayta ko'rish" : `Davom etish · ${startPercent}%`}
          </span>
        )}
      </button>
    );
  }

  const togglePlay = () => {
    const p = player.current;
    if (!p) return;
    if (playing) {
      p.pauseVideo?.();
      setPlaying(false);
    } else {
      p.playVideo?.();
      setPlaying(true);
    }
  };
  const toggleMute = () => {
    const p = player.current;
    if (!p) return;
    if (muted) {
      p.unMute?.();
      setMuted(false);
    } else {
      p.mute?.();
      setMuted(true);
    }
  };
  const setVol = (v: number) => {
    const p = player.current;
    if (p?.setVolume) p.setVolume(v);
  };
  const fullscreen = () => {
    const el = wrapRef.current;
    if (!el) return;
    const doc: any = document;
    if (doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement) {
      (doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen)?.call(doc);
    } else {
      const rfs = (el as any).requestFullscreen || (el as any).webkitRequestFullscreen || (el as any).msRequestFullscreen;
      if (rfs) rfs.call(el);
    }
  };

  return (
    <div className="yt-wrap player-frame" ref={wrapRef}>
      <div className="yt-holder" ref={holder} onClick={togglePlay} />
      <div className="player-chrome">
        <span className="player-chrome-title">{video.title}</span>
      </div>
      <div className="player-controls">
        <button type="button" className="pc-btn" onClick={togglePlay} aria-label={playing ? "To'xtatish" : "Ijro"}>
          <Icon name={playing ? "pause" : "play"} size={18} />
        </button>
        <button type="button" className="pc-btn" onClick={toggleMute} aria-label={muted ? "Ovozni yoqish" : "Ovozni o'chirish"}>
          <Icon name={muted ? "x" : "volume"} size={18} />
        </button>
        <input
          type="range"
          min={0}
          max={100}
          defaultValue={80}
          onChange={(e) => setVol(Number(e.target.value))}
          className="pc-volume"
          aria-label="Ovoz balandligi"
        />
        <span className="pc-time">{formatPlayerTime(currentTime)} / {formatPlayerTime(videoDuration)}</span>
        <input
          type="range"
          className="pc-seek"
          min={0}
          max={Math.max(1, videoDuration)}
          step={1}
          value={Math.min(currentTime, videoDuration || 0)}
          onChange={(e) => {
            const next = Number(e.target.value);
            player.current?.seekTo?.(next, true);
            setCurrentTime(next);
            tickRef.current = Date.now();
          }}
          aria-label="Videoni oldinga yoki orqaga surish"
        />
        <span className="pc-spacer" />
        <button type="button" className="pc-btn" onClick={fullscreen} aria-label="Katta/kichik ekran">
          <Icon name="maximize" size={18} />
        </button>
      </div>
      {failed && <div className="player-fail">Video yuklanmadi. Sahifani yangilab, qayta urinib ko'ring.</div>}
    </div>
  );
}
