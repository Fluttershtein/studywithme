import type { ReactNode } from "react";

export type IconName =
  | "home"
  | "play"
  | "pause"
  | "exam"
  | "bolt"
  | "swords"
  | "chat"
  | "trophy"
  | "sparkles"
  | "search"
  | "flame"
  | "coin"
  | "clock"
  | "users"
  | "star"
  | "send"
  | "x"
  | "check"
  | "arrow-right"
  | "arrow-left"
  | "plus"
  | "target"
  | "bell"
  | "lock"
  | "book"
  | "chart"
  | "pencil"
  | "more"
  | "user"
  | "volume"
  | "maximize"
  | "phone"
  | "instagram"
  | "help-circle"
  | "eye"
  | "eye-off";

const paths: Record<IconName, ReactNode> = {
  home: <path d="M3 10.5 12 3.2l9 7.3V20a1.5 1.5 0 0 1-1.5 1.5H14v-6.2H10v6.2H4.5A1.5 1.5 0 0 1 3 20z" />,
  play: <path d="M8.5 5.6v12.8L19 12z" />,
  pause: <path d="M9 5.5v13M15 5.5v13" />,
  exam: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M8 12.2l2.7 2.6L16.4 9" />
    </>
  ),
  bolt: <path d="M13.2 2.5 5 13.6h6l-1.2 7.9 8.2-11.1h-6z" />,
  swords: (
    <>
      <path d="M15.5 3.5h4v4l-8.6 8.6" />
      <path d="M4 20l3-3" />
      <path d="M4.5 4.5h4v4l10 10" />
      <path d="M20 20l-2.4-2.4" />
    </>
  ),
  chat: <path d="M4 5.5h16v10.8h-9.4L5 20.6v-4.3H4z" />,
  trophy: (
    <>
      <path d="M8 3.5h8v5.2a4 4 0 0 1-8 0z" />
      <path d="M8 5H4.5v1.6A3.4 3.4 0 0 0 8 10" />
      <path d="M16 5h3.5v1.6A3.4 3.4 0 0 1 16 10" />
      <path d="M12 12.7V16M9 20.5h6M10 16h4l.6 4.5H9.4z" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
      <path d="M18 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  flame: <path d="M12 21.5c3.6 0 6-2.5 6-5.8 0-4.3-4-5.9-4-9.8-3 1.4-5.7 4.7-5.7 7.4 0-1.6-1.4-2.6-1.4-2.6S4.5 13 4.5 15.7c0 3.3 3.9 5.8 7.5 5.8z" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v9M9.4 10h3.7a1.9 1.9 0 0 1 0 3.8H9.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3.2 2" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M3.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
      <path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M17.5 15.4c2 .6 3.3 2.3 3.3 4.6" />
    </>
  ),
  star: <path d="m12 3.6 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.9l6-.8z" />,
  send: <path d="M3.8 12 20.5 4l-7 16.5-2.7-6.6z" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.8 9.4 17 19 6.6" />,
  "arrow-right": <path d="M4.5 12h14M13 6.5l5.5 5.5L13 17.5" />,
  "arrow-left": <path d="M19.5 12h-14M11 6.5 5.5 12 11 17.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  bell: (
    <>
      <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10z" />
      <path d="M10 19a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10.5" rx="3" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 5.5V20.5" />
    </>
  ),
  chart: <path d="M4 20V4M4 20h16M8 17V11M12.5 17V7M17 17v-4" />,
  pencil: (
    <>
      <path d="M4 20.5h4.2L20 8.7a2.3 2.3 0 0 0-3.2-3.2L5 17.3z" />
      <path d="M15.3 6.6 17.9 9.2" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="18.5" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c0-3.7 3.4-6.2 7.5-6.2s7.5 2.5 7.5 6.2" />
    </>
  ),
  volume: (
    <>
      <path d="M5 9.5h3l4-3.5v12l-4-3.5H5z" />
      <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  maximize: (
    <>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </>
  ),
  phone: <path d="M7 3.8h3l1.5 4-2 1.6a15 15 0 0 0 5.1 5.1l1.6-2 4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 5 6a2 2 0 0 1 2-2.2z" />,
  instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.7" cy="6.8" r="1" fill="currentColor" />
    </>
  ),
  "help-circle": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.2 1-1.8 1.3-1.8 2.7M12 17h.01" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  "eye-off": (
    <>
      <path d="m3 3 18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.6M6.2 6.3C3.8 8 2.5 12 2.5 12s3.4 6 9.5 6c1.2 0 2.3-.2 3.3-.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
