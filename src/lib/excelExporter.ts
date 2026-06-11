/**
 * excelExporter.ts
 * excel_exporter.py からの移植。openpyxl → ExcelJS。
 */

import ExcelJS from "exceljs";
import type { Buffer as NodeBuffer } from "node:buffer";
import { OcrResult } from "./types";
import { isInFiscalYear } from "./util";

const HEADERS = ["ファイル名", "支払い日", "支払い金額", "支払い先", "警告"];
const YELLOW = "FFFF99";

export async function buildExcel(
  results: OcrResult[],
  existingBuffer?: Uint8Array | NodeBuffer | ArrayBuffer
): Promise<NodeBuffer> {
  const wb = new ExcelJS.Workbook();

  if (existingBuffer) {
    await wb.xlsx.load(existingBuffer as any);
  }

  let ws = wb.getWorksheet(1);

  if (!ws) {
    ws = wb.addWorksheet("receipts");
    ws.addRow(HEADERS);

    // ヘッダースタイル
    const headerRow = ws.getRow(1);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD9EAD3" },
      };
    });
  }

  // 列インデックス取得
  const headerRow = ws.getRow(1);
  const colMap: Record<string, number> = {};
  headerRow.eachCell((cell, colIdx) => {
    if (typeof cell.value === "string") colMap[cell.value] = colIdx;
  });

  const fileCol = colMap["ファイル名"] ?? 1;
  const dateCol = colMap["支払い日"] ?? 2;
  const amountCol = colMap["支払い金額"] ?? 3;
  const shopCol = colMap["支払い先"] ?? 4;
  const warnCol = colMap["警告"] ?? 5;

  const yellowFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${YELLOW}` },
  };

  for (const r of results) {
    const rowIdx = ws.rowCount + 1;
    const row = ws.getRow(rowIdx);

    const dateValue = r.date ? new Date(r.date) : null;
    let warnFlag = false;

    // ファイル名
    row.getCell(fileCol).value = r.fileName;

    // 支払い日
    const dateCell = row.getCell(dateCol);
    dateCell.value = dateValue;
    dateCell.numFmt = "yyyy-mm-dd";

    // 支払い金額
    const amountCell = row.getCell(amountCol);
    amountCell.value = r.amount;
    amountCell.numFmt = '"¥"#,##0';

    // 支払い先
    row.getCell(shopCol).value = r.shop;

    // 欠損チェック
    if (!dateValue) {
      dateCell.fill = yellowFill;
      warnFlag = true;
    }
    if (!r.amount) {
      amountCell.fill = yellowFill;
      warnFlag = true;
    }
    if (!r.shop) {
      row.getCell(shopCol).fill = yellowFill;
      warnFlag = true;
    }

    // 決算年度チェック
    if (r.date) {
      try {
        if (!isInFiscalYear(r.date)) {
          dateCell.fill = yellowFill;
          warnFlag = true;
        }
      } catch {
        warnFlag = true;
      }
    }

    row.getCell(warnCol).value = warnFlag;
    row.commit();
  }

  // 列幅自動調整
  ws.columns.forEach((col) => {
    let maxLen = 10;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      const len =
        v instanceof Date
          ? 10
          : Array.from(String(v ?? "")).reduce(
            (acc, c) => acc + (c.charCodeAt(0) > 256 ? 2 : 1),
            0
          );
      if (len > maxLen) maxLen = len;
    });
    col.width = maxLen + 2;
  });

  const buffer = await wb.xlsx.writeBuffer();
  return buffer as any;
}

/**
 * 既存Excelから行データを読み込む（重複チェック用）
 */
export async function readExcelRows(
  buffer: Uint8Array | NodeBuffer | ArrayBuffer
): Promise<
  {
    fileName: string;
    date: string | null;
    amount: number | null;
    shop: string | null;
  }[]
> {
  const wb = new ExcelJS.Workbook();

  await wb.xlsx.load(buffer as any);

  const ws = wb.getWorksheet(1);
  if (!ws) return [];


  const rows: Array<{
    fileName: string;
    date: string | null;
    amount: number | null;
    shop: string | null;
  }> = [];

  ws.eachRow((row, idx) => {
    if (idx === 1) return; // ヘッダースキップ
    const fileName = String(row.getCell(1).value ?? "");
    const rawDate = row.getCell(2).value;
    const rawAmount = row.getCell(3).value;
    const rawShop = row.getCell(4).value;

    const date =
      rawDate instanceof Date ? rawDate.toISOString().slice(0, 10) : null;
    const amount =
      typeof rawAmount === "number" ? rawAmount : null;
    const shop = rawShop ? String(rawShop) : null;

    rows.push({ fileName, date, amount, shop });
  });

  return rows;
}
