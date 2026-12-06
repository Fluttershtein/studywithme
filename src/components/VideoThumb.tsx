import { useState } from "react";
import { youtubeId } from "../api";

const sourcesFor = (code: string, big: boolean) =>
  big
    ? [`https://i.ytimg.com/vi/${code}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${code}/hqdefault.jpg`]
    : [`https://i.ytimg.com/vi/${code}/hqdefault.jpg`, `https://i.ytimg.com/vi/${code}/mqdefault.jpg`];

export function VideoThumb({
  id,
  alt,
  big = false,
  className = "",
}: {
  id: string;
  alt: string;
  big?: boolean;
  className?: string;
}) {
  const code = youtubeId(id);
  const [step, setStep] = useState(0);
  if (!code) return null;
  const sources = sourcesFor(code, big);
  return (
    <img
      className={`video-thumb ${className}`.trim()}
      src={sources[Math.min(step, sources.length - 1)]}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => (s < sources.length - 1 ? s + 1 : s))}
    />
  );
}
