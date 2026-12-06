export function Logo({ size = 38, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      className={`swm-logo ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="StudyWithMe"
    >
      <defs>
        <linearGradient id="swmTile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b1b30" />
          <stop offset="1" stopColor="#07070d" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill="url(#swmTile)" />
      <rect x="1" y="1" width="62" height="62" rx="16" fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="1.4" />
      <text
        x="33"
        y="40.5"
        textAnchor="middle"
        fontFamily="Outfit, ui-sans-serif, system-ui, sans-serif"
        fontSize="25"
        fontWeight="800"
        fontStyle="italic"
        letterSpacing="-2.2"
        fill="#ffffff"
      >
        SWM
      </text>
    </svg>
  );
}
