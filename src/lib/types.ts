export interface OcrResult {
  /** 元ファイル名 */
  fileName: string;
  /** base64エンコードされたファイル内容 */
  fileData: string;
  /** MIMEタイプ */
  mimeType: string;
  /** 抽出された支払い日 (YYYY-MM-DD) */
  date: string | null;
  /** 抽出された支払い金額 */
  amount: number | null;
  /** 抽出された支払い先 */
  shop: string | null;
}

export interface DuplicateEntry {
  result: OcrResult;
  reason: string;
}

export interface ProcessResult {
  results: OcrResult[];
  duplicates: DuplicateEntry[];
  ocrCount: number;
  status: "ok" | "over_limit" | "error";
}

export interface UsageRecord {
  count: number;
  month: string;
}

export interface ExcelRow {
  fileName: string;
  date: string | null;
  amount: number | null;
  shop: string | null;
  warning: boolean;
}
