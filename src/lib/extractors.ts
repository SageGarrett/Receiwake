/**
 * extractors.ts
 * extractors.py からの移植。OCRテキストから日付・金額・店名を正規表現で抽出する。
 */

const AMOUNT_PRIORITY_KEYWORDS = [
  "支払合計",
  "TOTAL",
  "Total",
  "請求額",
  "請求金額",
  "領収額",
  "領収金額",
];

const CURRENCY_SYMBOLS = ["¥", "￥", "円"];

const DATE_KEYWORDS = ["発行日", "注文日"];

const IGNORE_WORDS = [
  "領収",
  "領",
  "請求",
  "合計",
  "小計",
  "消費税",
  "税込",
  "税",
  "番号",
  "TEL",
  "電話",
  "日時",
  "印刷",
  "担当",
  "内訳",
  "但",
  "No.",
  "クレジットカード",
  "日付",
  "として",
  "お買い上げ",
  "ありがとうございました",
  "年",
  "メータ",
  "代金",
  "金額",
  "¥",
  "￥",
  "円",
  "番号",
  "車番",
  "%",
  "割引",
  "株式会社SUN",
  "丁目",
  "大阪府",
  "号室",
  "支払",
  "明細",
  "様",
  "責No",
  "ビルディング",
];

export function extractAmount(text: string): number | null {
  if (!text) return null;

  const lines = text
    .split("\n")
    .map((l) => l.replace(/,/g, "").replace(/ /g, "").replace(/　/g, ""))
    .filter((l) => l.trim());

  // 合計キーワード（最優先）
  for (let i = 0; i < lines.length; i++) {
    if (AMOUNT_PRIORITY_KEYWORDS.some((k) => lines[i].includes(k))) {
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
        const nums = lines[j].match(/\d+/g);
        if (nums) return parseInt(nums[nums.length - 1], 10);
      }
    }
  }

  // 但の前に金額があるパターン
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("但")) {
      for (let j = i - 1; j > Math.max(i - 4, -1); j--) {
        const nums = lines[j].match(/\d+/g);
        if (nums) return parseInt(nums[nums.length - 1], 10);
      }
    }
  }

  // ¥ベース（最大値取得）
  const candidates: number[] = [];
  for (const line of lines) {
    if (CURRENCY_SYMBOLS.some((sym) => line.includes(sym))) {
      const nums = line.match(/\d+/g);
      if (nums) candidates.push(...nums.map(Number));
    }
  }

  return candidates.length > 0 ? Math.max(...candidates) : null;
}

export function extractDate(text: string): string | null {
  if (!text) return null;

  const lines = text
    .split("\n")
    .map((l) => l.replace(/ /g, "").replace(/　/g, ""))
    .filter((l) => l.trim());

  // 日付キーワード付き行を優先
  for (const line of lines) {
    if (DATE_KEYWORDS.some((k) => line.includes(k))) {
      const m = line.match(/(20\d{2})[/\-年](\d{1,2})[/\-月](\d{1,2})/);
      if (m) {
        const [, y, mo, d] = m;
        if (isValidDate(y, mo, d))
          return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
      }
    }
  }

  // 西暦
  for (const line of lines) {
    const m = line.match(/(20\d{2})[/\-年](\d{1,2})[/\-月](\d{1,2})/);
    if (m) {
      const [, y, mo, d] = m;
      if (isValidDate(y, mo, d))
        return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
  }

  // 和暦（令和・R）
  for (const line of lines) {
    const m = line.match(/(?:令和|R)(\d{1,2})年(\d{1,2})月(\d{1,2})/);
    if (m) {
      const [, y, mo, d] = m;
      const year = 2018 + parseInt(y, 10);
      if (isValidDate(String(year), mo, d))
        return `${year}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
  }

  return null;
}

export function extractShop(text: string): string | null {
  if (!text) return null;

  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !isNoise(l));

  if (!lines.length) return null;

  return lines.reduce((best, l) => (score(l) > score(best) ? l : best));
}

function isNoise(text: string): boolean {
  if (!text || text.length <= 1) return true;
  if (/^[\d\s\-.,:/¥#+()\u30FB]+$/.test(text)) return true;
  if (IGNORE_WORDS.some((w) => text.includes(w))) return true;
  return false;
}

function score(text: string): number {
  let s = 0;
  if (/[ぁ-んァ-ン一-龥]/.test(text)) s += 3;
  if (/[A-Za-z]/.test(text)) s += 3;
  s += text.length;
  if (/(店|株式会社|会社|医院|クリニック|法人)/.test(text)) s += 5;
  const digitRatio = [...text].filter((c) => /\d/.test(c)).length / text.length;
  if (digitRatio > 0.5) s -= 5;
  return s;
}

function isValidDate(y: string, mo: string, d: string): boolean {
  const dt = new Date(parseInt(y), parseInt(mo) - 1, parseInt(d));
  return (
    dt.getFullYear() === parseInt(y) &&
    dt.getMonth() === parseInt(mo) - 1 &&
    dt.getDate() === parseInt(d)
  );
}
