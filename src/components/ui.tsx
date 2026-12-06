import type { ReactNode } from "react";

export function Ring({
  percent,
  size = 128,
  stroke = 10,
  children,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(100, percent)) / 100) * c;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.09)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ringGrad)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dasharray .6s ease" }}
        />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c6ff4a" />
            <stop offset="60%" stopColor="#3ddcff" />
            <stop offset="100%" stopColor="#7c5cff" />
          </linearGradient>
        </defs>
      </svg>
      <div className="ring-inner">{children}</div>
    </div>
  );
}

export function Bar({ value, max = 100, tone }: { value: number; max?: number; tone?: string }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="bar">
      <span style={{ width: `${pct}%`, background: tone }} />
    </div>
  );
}

export function Avatar({
  text,
  color,
  size = 40,
  picture,
  onClick,
}: {
  text: string;
  color: string;
  size?: number;
  picture?: string | null;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      className="avatar"
      type={onClick ? "button" : undefined}
      onClick={onClick}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: picture
          ? "transparent"
          : `linear-gradient(145deg, ${color}, ${color}66)`,
        cursor: onClick ? "pointer" : "default",
        padding: 0,
        border: "none",
      }}
    >
      {picture ? (
        <img src={picture} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
      ) : (
        text
      )}
    </Tag>
  );
}

export function SectionHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-head">
      <div>
        <h2>{title}</h2>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => {
        const parts = line.split("**");
        return (
          <span key={i} className="rich-line">
            {parts.map((p, j) =>
              j % 2 === 1 ? <strong key={j}>{p}</strong> : <span key={j}>{p}</span>
            )}
          </span>
        );
      })}
    </>
  );
}
