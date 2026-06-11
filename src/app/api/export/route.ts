/**
 * /api/export
 * OCR結果を受け取り、Excelを生成してZIPでレスポンスする。
 * excel_exporter.py の処理に対応。
 *
 * POST application/json:
 *   results: OcrResult[]
 *   existingExcel?: string (base64)
 */

import { NextRequest, NextResponse } from "next/server";
import { buildExcel } from "@/lib/excelExporter";
import { OcrResult } from "@/lib/types";
import archiver from "archiver";
import { Readable } from "stream";

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const results: OcrResult[] = body.results;
    const existingExcelB64: string | null = body.existingExcel ?? null;

    const existingBuffer = existingExcelB64
      ? Buffer.from(existingExcelB64, "base64")
      : undefined;

    // Excel生成
    const excelBuffer = await buildExcel(results, existingBuffer);

    // ZIPに詰める
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const archive = archiver("zip", { zlib: { level: 6 } });

      archive.on("data", (chunk: Buffer) => chunks.push(chunk));
      archive.on("end", resolve);
      archive.on("error", reject);

      // Excel
      archive.append(Readable.from(excelBuffer), { name: "receipts.xlsx" });

      // レシートファイル
      for (const r of results) {
        const fileBuffer = Buffer.from(r.fileData, "base64");
        archive.append(Readable.from(fileBuffer), { name: r.fileName });
      }

      archive.finalize();
    });

    const zipBuffer = Buffer.concat(chunks);

    return new NextResponse(zipBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="Receipt2Excel.zip"',
        "Content-Length": String(zipBuffer.length),
      },
    });
  } catch (err) {
    console.error("export route error:", err);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
