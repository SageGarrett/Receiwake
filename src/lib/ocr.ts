/**
 * ocr.ts
 * processor.py からの移植。Azure Form Recognizer でレシートをOCR処理する。
 * Node.js環境ではPDFページ変換に pdf-to-png-converter を、
 * HEICには heic-convert を使用する。
 */

import {
  AzureKeyCredential,
  DocumentAnalysisClient,
  type DocumentField,
} from "@azure/ai-form-recognizer";
import { extractAmount, extractDate, extractShop } from "./extractors";
import { OcrResult } from "./types";

let _client: DocumentAnalysisClient | null = null;

function getClient(): DocumentAnalysisClient {
  if (_client) return _client;
  const endpoint = process.env.AZURE_ENDPOINT!;
  const key = process.env.AZURE_KEY!;
  _client = new DocumentAnalysisClient(endpoint, new AzureKeyCredential(key));
  return _client;
}

export interface FileInput {
  fileName: string;
  data: Buffer;
  mimeType: string;
}

/**
 * 複数ファイルをOCR処理する。
 * PDF は各ページを PNG に変換してから送る。
 * HEIC は JPEG に変換してから送る。
 */
export async function processAll(files: FileInput[]): Promise<OcrResult[]> {
  const results: OcrResult[] = [];

  for (const file of files) {
    try {
      const pages = await toJpegPages(file);
      const result = await runOcr(pages, file.fileName, file.data.toString("base64"), file.mimeType);
      results.push(result);
    } catch (err) {
      console.error(`OCR失敗: ${file.fileName}`, err);
      throw err;
    }
  }

  return results;
}

/**
 * ファイルを JPEG バッファの配列に変換する。
 * PDF は 1ページ = 1バッファ、その他は 1要素。
 */
async function toJpegPages(file: FileInput): Promise<Buffer[]> {
  const name = file.fileName.toLowerCase();

  if (name.endsWith(".pdf")) {
    throw new Error("PDF not supported yet");
  }
  // if (name.endsWith(".pdf")) {
  //   // const { pdfToPng } = await import("pdf-to-png-converter");

  //   const pages = await pdfToPng(file.data, {
  //     viewportScale: 2.0,
  //   });

  //   return pages
  //     .map((p) => p.content)
  //     .filter((content): content is Buffer => content !== undefined);
  // }

  if (name.endsWith(".heic") || name.endsWith(".heif")) {
    const convert = (await import("heic-convert")).default;
    const jpegBuffer = await convert({
      buffer: file.data,
      format: "JPEG",
      quality: 0.85,
    });
    return [Buffer.from(jpegBuffer)];
  }

  // JPEG / PNG → そのまま
  return [file.data];
}

/**
 * 画像バッファ群をAzureに送りOCR結果を返す。
 */
async function runOcr(
  pages: Buffer[],
  fileName: string,
  fileData: string,
  mimeType: string
): Promise<OcrResult> {
  const client = getClient();
  const pageResults: Array<{
    date: string | null;
    amount: number | null;
    shop: string | null;
  }> = [];
  const fullTextParts: string[] = [];

  for (const pageBuffer of pages) {
    const sharp = (await import("sharp")).default;

    // リサイズ（2000x2000以内）
    const resized = await sharp(pageBuffer)
      .resize(2000, 2000, { fit: "inside" })
      .jpeg({ quality: 85 })
      .toBuffer();

    const poller = await client.beginAnalyzeDocument(
      "prebuilt-receipt",
      resized,
    );
    const result = await poller.pollUntilDone();

    // 全テキスト収集
    const pageText =
      result.pages
        ?.flatMap((p) => p.lines?.map((l) => l.content) ?? [])
        .join("\n") ?? "";
    fullTextParts.push(pageText);

    for (const doc of result.documents ?? []) {
      const fields = doc.fields ?? {};
      pageResults.push({
        date: normalizeDate(getFieldValue(fields["TransactionDate"])),
        amount: normalizeAmount(getFieldValue(fields["Total"])),
        shop: cleanShopName(getFieldValue(fields["MerchantName"])),
      });
    }
  }

  // 複数ページをマージ
  const merged = mergeResults(pageResults);
  const fullText = fullTextParts.join("\n");

  // フォールバック補完
  if (!merged.date) merged.date = extractDate(fullText);
  if (!merged.amount) merged.amount = extractAmount(fullText);
  if (!merged.shop || merged.shop === "株式会社SUN")
    merged.shop = extractShop(fullText);

  return {
    fileName,
    fileData,
    mimeType,
    ...merged,
  };
}

function getFieldValue(field: DocumentField | undefined): unknown {
  if (!field) return undefined;
  if ("value" in field) return field.value;
  return field.content;
}

function mergeResults(
  results: Array<{ date: string | null; amount: number | null; shop: string | null }>
): { date: string | null; amount: number | null; shop: string | null } {
  if (!results.length) return { date: null, amount: null, shop: null };

  const date = results.find((r) => r.date)?.date ?? null;
  const amounts = results.map((r) => r.amount).filter((a): a is number => a !== null);
  const amount = amounts.length > 0 ? Math.max(...amounts) : null;
  const shop = results.find((r) => r.shop)?.shop ?? null;

  return { date, amount, shop };
}

function normalizeDate(v: unknown): string | null {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string") return v;
  return null;
}

function normalizeAmount(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : Math.trunc(n);
}

function cleanShopName(text: unknown): string | null {
  if (!text || typeof text !== "string") return null;
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.length > 0 ? lines.reduce((a, b) => (a.length >= b.length ? a : b)) : null;
}
