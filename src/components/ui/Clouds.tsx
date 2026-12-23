import { useSettings } from "../../settings/performance";

const shape = "M30 72C4 72 4 42 32 42C30 16 68 8 82 28C94 0 148 4 148 36C176 26 196 72 162 72Z";
const flat = "M19 80a19 18 0 0 1 0-36h21a32 30 0 0 1 61-11a25 23 0 0 1 46 11h24a19 18 0 0 1 0 36Z";

interface CloudsProps {
  positions: string[];
}

export default function Clouds({ positions }: CloudsProps) {
  const { clouds } = useSettings();

  return positions.map((position, index) => (
    <svg
      key={position}
      aria-hidden="true"
      viewBox="0 0 190 80"
      style={{ animationDelay: `${index * -1.7}s` }}
      className={`absolute z-2 ${clouds ? "motion-safe:animate-float" : ""} ${position}`}
    >
      <path d={shape} className="fill-diwa-light-gray minimal:hidden" />
      <path d={shape} transform="translate(5 0) scale(0.95 0.88)" className="fill-white minimal:hidden" />
      <path d={flat} className="hidden fill-white/95 minimal:block" />
    </svg>
  ));
}