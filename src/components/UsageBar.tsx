"use client";

interface Props {
  count: number;
  max: number;
}

export default function UsageBar({ count, max }: Props) {
  const pct = Math.min((count / max) * 100, 100);
  const isWarn = pct >= 80;
  const isDanger = pct >= 95;

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-ink/50 font-mono text-xs whitespace-nowrap">
        今月のOCR使用回数
      </span>
      <div className="flex-1 h-1.5 bg-mist rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isDanger
              ? "bg-danger"
              : isWarn
              ? "bg-warn"
              : "bg-accent"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className={`font-mono text-xs tabular-nums ${
          isDanger ? "text-danger" : isWarn ? "text-warn" : "text-ink/60"
        }`}
      >
        {count.toLocaleString()} / {max.toLocaleString()}
      </span>
    </div>
  );
}
