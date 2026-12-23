const sheets = [
  { level: 1, y: 25 },
  { level: 2, y: 17 },
  { level: 3, y: 9 }
];

interface LayerIconProps {
  level: number;
  active?: boolean;
  className?: string;
}

export default function LayerIcon({ level, active = false, className = "w-9" }: LayerIconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 34"
      strokeWidth="2.2"
      strokeLinejoin="round"
      className={`shrink-0 stroke-diwa-dark-blue ${className}`}
    >
      {sheets.map((sheet) => (
        <path
          key={sheet.level}
          d={`M20 ${sheet.y - 7}L37 ${sheet.y}L20 ${sheet.y + 7}L3 ${sheet.y}Z`}
          className={
            sheet.level !== level
              ? "fill-white"
              : active
                ? "fill-diwa-blue minimal:fill-diwa-cyan"
                : "fill-diwa-gold minimal:fill-diwa-cyan"
          }
        />
      ))}
    </svg>
  )
}