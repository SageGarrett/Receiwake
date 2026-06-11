/**
 * util.ts
 * util.py からの移植。値の正規化。
 */

export function normalize(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;

  if (v instanceof Date) {
    return v.toISOString().slice(0, 10); // YYYY-MM-DD
  }

  const n = Number(v);
  if (!isNaN(n) && typeof v !== "boolean") return Math.trunc(n);

  return String(v).trim();
}

export function isInFiscalYear(dateStr: string): boolean {
  const dt = new Date(dateStr);
  const today = new Date();

  let start: Date;
  if (today >= new Date(today.getFullYear(), 2, 1)) {
    // 3/1以降
    start = new Date(today.getFullYear(), 2, 1);
  } else {
    start = new Date(today.getFullYear() - 1, 2, 1);
  }

  const end = new Date(start.getFullYear() + 1, 2, 1);
  return dt >= start && dt < end;
}

export function currentMonth(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}
