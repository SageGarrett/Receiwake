"use client";

import { useState, useEffect, useCallback } from "react";
import DropZone from "@/components/DropZone";
import ResultTable from "@/components/ResultTable";
import UsageBar from "@/components/UsageBar";
import { OcrResult } from "@/lib/types";

interface DuplicateSummary {
  fileName: string;
  reason: string;
}

interface OcrResponse {
  status: "ok" | "over_limit" | "error";
  results: OcrResult[];
  duplicates: DuplicateSummary[];
  ocrCount: number;
  maxOcrCount: number;
}

type Phase = "idle" | "ocr" | "export" | "done" | "error";

export default function HomePage() {
  const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
  const [existingExcel, setExistingExcel] = useState<File | null>(null);
  const [ocrResults, setOcrResults] = useState<OcrResult[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateSummary[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [ocrCount, setOcrCount] = useState(0);
  const [maxOcrCount, setMaxOcrCount] = useState(1000);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  // 使用回数を初期ロード
  useEffect(() => {
    fetch("/api/usage")
      .then((r) => r.json())
      .then((d) => {
        setOcrCount(d.count ?? 0);
        setMaxOcrCount(d.max ?? 1000);
      })
      .catch(() => { });
  }, []);

  const handleReceiptFiles = useCallback((files: File[]) => {
    setReceiptFiles((prev) => {
      const names = new Set(prev.map((f) => f.name));
      const added = files.filter((f) => !names.has(f.name));
      return [...prev, ...added];
    });
  }, []);

  const handleRemoveReceipt = (index: number) => {
    setReceiptFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExcelFile = (files: File[]) => {
    setExistingExcel(files[0] ?? null);
  };

  const handleSubmit = async () => {
    if (!receiptFiles.length) return;

    setPhase("ocr");
    setErrorMsg("");
    setDownloadUrl(null);
    setOcrResults([]);
    setDuplicates([]);

    try {
      // ── Step 1: OCR ───────────────────────────────────
      const form = new FormData();
      for (const f of receiptFiles) form.append("files[]", f);
      if (existingExcel) form.append("existingExcel", existingExcel);

      const ocrRes = await fetch("/api/ocr", { method: "POST", body: form });

      if (ocrRes.status === 429) {
        setErrorMsg("今月の利用上限を超えるため処理できませんでした。");
        setPhase("error");
        return;
      }
      if (!ocrRes.ok) {
        setErrorMsg("OCR処理中にエラーが発生しました。");
        setPhase("error");
        return;
      }

      const ocrData: OcrResponse = await ocrRes.json();
      setOcrResults(ocrData.results);
      setDuplicates(ocrData.duplicates);
      setOcrCount(ocrData.ocrCount);
      setMaxOcrCount(ocrData.maxOcrCount);

      if (!ocrData.results.length) {
        setPhase("done");
        return;
      }

      // ── Step 2: Export ────────────────────────────────
      setPhase("export");

      let existingExcelB64: string | null = null;

      if (existingExcel) {
        const buf = await existingExcel.arrayBuffer();
        existingExcelB64 = Buffer.from(buf).toString("base64");
      }

      const exportRes = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results: ocrData.results, existingExcel: existingExcelB64 }),
      });

      if (!exportRes.ok) {
        setErrorMsg("Excel出力中にエラーが発生しました。");
        setPhase("error");
        return;
      }

      const blob = await exportRes.blob();
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setPhase("done");
    } catch {
      setErrorMsg("予期しないエラーが発生しました。");
      setPhase("error");
    }
  };

  const handleReset = () => {
    setPhase("idle");
    setReceiptFiles([]);
    setExistingExcel(null);
    setOcrResults([]);
    setDuplicates([]);
    setErrorMsg("");
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setDownloadUrl(null);
  };

  const isProcessing = phase === "ocr" || phase === "export";

  return (
    <div className="min-h-screen bg-paper">
      {/* ヘッダー */}
      <header className="border-b border-mist bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ReceiptIcon />
            <div>
              <h1 className="font-semibold text-ink leading-none">Receipt2Excel</h1>
              <p className="text-xs text-ink/40 mt-0.5">レシートOCR → Excel変換</p>
            </div>
          </div>
          <UsageBar count={ocrCount} max={maxOcrCount} />
        </div>
      </header>

      {/* メイン */}
      <main className="max-w-3xl mx-auto px-6 py-10 space-y-8">

        {phase === "idle" || phase === "error" ? (
          <>
            {/* 既存Excel（任意） */}
            <section className="space-y-2">
              <label className="block text-sm font-medium text-ink/70">
                既存Excel <span className="text-ink/30 font-normal">（任意）</span>
              </label>
              <DropZone
                onFiles={handleExcelFile}
                accept=".xlsx"
                label="既存のExcelファイルをドロップ"
                sublabel=".xlsx — 追記モードで使用します"
                files={existingExcel ? [existingExcel] : []}
                onRemove={() => setExistingExcel(null)}
              />
            </section>

            {/* レシートアップロード */}
            <section className="space-y-2">
              <label className="block text-sm font-medium text-ink/70">
                レシート <span className="text-danger/70 font-normal text-xs">必須</span>
              </label>
              <DropZone
                onFiles={handleReceiptFiles}
                accept=".jpg,.jpeg,.png,.pdf,.heic,.heif"
                multiple
                label="レシートをドロップ、または選択"
                sublabel="JPG / PNG / PDF / HEIC — 複数可"
                files={receiptFiles}
                onRemove={handleRemoveReceipt}
              />
            </section>

            {/* エラー表示 */}
            {phase === "error" && errorMsg && (
              <div className="bg-danger/5 border border-danger/20 rounded-xl px-4 py-3 text-sm text-danger">
                {errorMsg}
              </div>
            )}

            {/* 実行ボタン */}
            <button
              onClick={handleSubmit}
              disabled={!receiptFiles.length}
              className={`
                w-full py-3.5 rounded-xl font-medium text-sm transition-all duration-200
                ${receiptFiles.length
                  ? "bg-accent text-white hover:bg-accent-light active:scale-[0.99] shadow-sm shadow-accent/20"
                  : "bg-mist text-ink/30 cursor-not-allowed"
                }
              `}
            >
              処理開始
              {receiptFiles.length > 0 && (
                <span className="ml-2 opacity-60">
                  ({receiptFiles.length}件)
                </span>
              )}
            </button>
          </>
        ) : null}

        {/* 処理中 */}
        {isProcessing && (
          <div className="flex flex-col items-center gap-6 py-16">
            <Spinner />
            <div className="text-center">
              <p className="font-medium text-ink/80">
                {phase === "ocr" ? "OCR処理中..." : "Excel出力中..."}
              </p>
              <p className="text-xs text-ink/40 mt-1">
                {phase === "ocr"
                  ? "Azure Form Recognizerでレシートを解析しています"
                  : "Excelファイルとレシートを圧縮しています"}
              </p>
            </div>
            {/* プログレスステップ */}
            <div className="flex items-center gap-2 text-xs">
              <Step label="OCR" active={phase === "ocr"} done={phase === "export"} />
              <div className="w-8 h-px bg-mist" />
              <Step label="Excel出力" active={phase === "export"} done={phase !== "ocr"} />
            </div>
          </div>
        )}

        {/* 結果 */}
        {phase === "done" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-ink">処理完了</h2>
              <button
                onClick={handleReset}
                className="text-xs text-accent hover:text-accent-light transition-colors"
              >
                ← 最初からやり直す
              </button>
            </div>

            {downloadUrl && (
              <a
                href={downloadUrl}
                download="Receipt2Excel.zip"
                className="flex items-center justify-center gap-2 w-full py-3.5 bg-success text-white rounded-xl font-medium text-sm hover:brightness-110 transition-all shadow-sm shadow-success/20"
              >
                <DownloadIcon />
                Excel・レシートをダウンロード（ZIP）
              </a>
            )}

            <ResultTable results={ocrResults} duplicates={duplicates} />
          </div>
        )}
      </main>
    </div>
  );
}

/* ─── 小コンポーネント ─────────────────────────────────────── */

function ReceiptIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-accent">
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1" />
      <line x1="9" y1="12" x2="15" y2="12" />
      <line x1="9" y1="16" x2="13" y2="16" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function Spinner() {
  return (
    <div className="w-10 h-10 border-2 border-mist border-t-accent rounded-full animate-spin" />
  );
}

function Step({ label, active, done }: { label: string; active: boolean; done: boolean }) {
  return (
    <div className={`flex items-center gap-1.5 ${active ? "text-accent" : done ? "text-success" : "text-ink/30"}`}>
      <div className={`w-2 h-2 rounded-full ${active ? "bg-accent animate-pulse" : done ? "bg-success" : "bg-mist"}`} />
      <span>{label}</span>
    </div>
  );
}
