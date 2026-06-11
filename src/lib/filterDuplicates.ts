/**
 * filterDuplicates.ts
 * filter_duplicates_and_rename.py からの移植。
 * ファイルシステムへのリネームは不要（インメモリで完結）。
 * ファイル名の重複回避は fileName フィールドを更新することで対応。
 */

import { OcrResult, DuplicateEntry } from "./types";
import { normalize } from "./util";

interface ExistingData {
  keys: Set<string>;
  fileNames: Set<string>;
}

export function filterDuplicates(
  existingRows: Array<{ fileName: string; date: string | null; amount: number | null; shop: string | null }>,
  results: OcrResult[]
): { filtered: OcrResult[]; duplicates: DuplicateEntry[] } {
  const existing = loadExistingData(existingRows);
  const incomingKeys = new Set<string>();
  const nameCounts = new Map<string, number>();

  // 既存ファイル名からカウント初期化
  for (const name of existing.fileNames) {
    const base = name.replace(/\.[^.]+$/, "").split("_")[0];
    nameCounts.set(base, (nameCounts.get(base) ?? 0) + 1);
  }

  const filtered: OcrResult[] = [];
  const duplicates: DuplicateEntry[] = [];

  for (const r of results) {
    const key = buildKey(r.date, r.amount, r.shop);

    if (existing.keys.has(key)) {
      duplicates.push({ result: r, reason: "既存Excelと重複" });
      continue;
    }

    if (incomingKeys.has(key)) {
      duplicates.push({ result: r, reason: "レシートファイル内で重複" });
      continue;
    }

    incomingKeys.add(key);

    // ファイル名生成
    const ext = r.fileName.slice(r.fileName.lastIndexOf("."));
    if (!r.date) {
      // 日付なし → 元ファイル名を維持
    } else {
      const base = r.date;
      nameCounts.set(base, (nameCounts.get(base) ?? 0) + 1);
      const count = nameCounts.get(base)!;
      r.fileName = count === 1 ? `${base}${ext}` : `${base}_${count}${ext}`;
    }

    filtered.push(r);
  }

  return { filtered, duplicates };
}

function loadExistingData(
  rows: Array<{ fileName: string; date: string | null; amount: number | null; shop: string | null }>
): ExistingData {
  const keys = new Set<string>();
  const fileNames = new Set<string>();

  for (const row of rows) {
    if (row.fileName) fileNames.add(row.fileName);
    keys.add(buildKey(row.date, row.amount, row.shop));
  }

  return { keys, fileNames };
}

function buildKey(
  date: string | null,
  amount: number | null,
  shop: string | null
): string {
  return `${normalize(date)}|${normalize(amount)}|${normalize(shop ?? "")}`;
}
