const shape = "M30 72C4 72 4 42 32 42C30 16 68 8 82 28C94 0 148 4 148 36C176 26 196 72 162 72Z";

interface CloudsProps {
  positions: string[];
}

export default function Clouds({ positions }: CloudsProps) {
  return positions.map((position, index) => (
    <svg key={position} aria-hidden="true" viewBox="0 0 190 80" style={{ animationDelay: `${index * -1.7}s` }} className={`absolute z-2 motion-safe:animate-float ${position}`}>
      <path d={shape} className="fill-diwa-light-gray" />
      <path d={shape} transform="translate(5 0) scale(0.95 0.88)" className="fill-white" />
    </svg>
  ));
}