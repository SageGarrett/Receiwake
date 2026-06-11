/**
 * /api/ocr
 * レシートファイルを受け取り、OCR処理を実行して結果を返す。
 * processor.py + app.py の処理フローを統合。
 *
 * POST multipart/form-data:
 *   files[]: レシートファイル（複数可）
 *   existingExcel?: 既存Excelファイル（任意）
 */

import { NextRequest, NextResponse } from "next/server";
import { processAll, FileInput } from "@/lib/ocr";
import { filterDuplicates } from "@/lib/filterDuplicates";
import { readExcelRows } from "@/lib/excelExporter";
import { adminDb } from "@/lib/firebaseAdmin";
import { currentMonth } from "@/lib/util";

const MAX_OCR_COUNT = parseInt(process.env.MAX_OCR_COUNT ?? "1000", 10);
const DOC_ID = "global";

export const runtime = "nodejs";
export const maxDuration = 300; // Vercel: 5分タイムアウト

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();

    // ── OCR使用回数チェック ──────────────────────────────
    const usageRef = adminDb.collection("usage").doc(DOC_ID);
    const usageSnap = await usageRef.get();
    const month = currentMonth();

    let currentCount = 0;
    if (usageSnap.exists) {
      const data = usageSnap.data()!;
      currentCount = data.month === month ? data.count : 0;
    }

    const files = form.getAll("files[]") as File[];
    const existingExcelFile = form.get("existingExcel") as File | null;

    // PDF は複数ページがあり得るため、ページ数で見積もる（ここでは1ファイル=1として概算）
    const expectedCount = files.length;

    if (currentCount + expectedCount > MAX_OCR_COUNT) {
      return NextResponse.json(
        { status: "over_limit", ocrCount: currentCount },
        { status: 429 }
      );
    }

    // ── ファイルをBufferに変換 ──────────────────────────
    const fileInputs: FileInput[] = await Promise.all(
      files.map(async (file) => ({
        fileName: file.name,
        data: Buffer.from(await file.arrayBuffer()),
        mimeType: file.type,
      }))
    );

    // ── OCR実行 ────────────────────────────────────────
    let ocrResults;
    try {
      ocrResults = await processAll(fileInputs);
    } catch {
      return NextResponse.json({ status: "error" }, { status: 500 });
    }

    // ── 使用回数を更新 ─────────────────────────────────
    const newCount = currentCount + ocrResults.length;
    await usageRef.set({ count: newCount, month }, { merge: true });

    // ── 既存Excelから重複チェック ──────────────────────
    let existingRows: Array<{
      fileName: string;
      date: string | null;
      amount: number | null;
      shop: string | null;
    }> = [];

    if (existingExcelFile) {
      const buf = Buffer.from(await existingExcelFile.arrayBuffer());
      existingRows = await readExcelRows(buf);
    }

    const { filtered, duplicates } = filterDuplicates(existingRows, ocrResults);

    return NextResponse.json({
      status: "ok",
      results: filtered,
      duplicates: duplicates.map((d) => ({
        fileName: d.result.fileName,
        reason: d.reason,
      })),
      ocrCount: newCount,
      maxOcrCount: MAX_OCR_COUNT,
    });
  } catch (err) {
    console.error("OCR route error:", err);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
