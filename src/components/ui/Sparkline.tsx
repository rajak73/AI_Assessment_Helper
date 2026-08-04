export function Sparkline({
  points,
  color = "var(--good)",
}: {
  points: number[];
  color?: string;
}) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const step = 100 / (points.length - 1);
  const coords = points
    .map((p, i) => {
      const x = i * step;
      const y = 24 - ((p - min) / range) * 22 - 1;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      className="mt-2.5 h-[26px] w-full"
      viewBox="0 0 100 26"
      preserveAspectRatio="none"
      aria-hidden
    >
      <polyline points={coords} fill="none" stroke={color} strokeWidth="2" />
    </svg>
  );
}
