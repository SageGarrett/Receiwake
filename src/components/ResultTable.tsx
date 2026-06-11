"use client";

import { OcrResult } from "@/lib/types";

interface DuplicateSummary {
  fileName: string;
  reason: string;
}

interface Props {
  results: OcrResult[];
  duplicates: DuplicateSummary[];
}

export default function ResultTable({ results, duplicates }: Props) {
  return (
    <div className="space-y-4">
      {/* 処理結果テーブル */}
      <div>
        <p className="text-sm font-medium text-ink/60 mb-2">
          処理済み <span className="text-accent font-semibold">{results.length}</span> 件
        </p>
        <div className="overflow-x-auto rounded-xl border border-mist">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-ink text-paper">
                <th className="text-left px-4 py-3 font-medium">ファイル名</th>
                <th className="text-left px-4 py-3 font-medium">支払い日</th>
                <th className="text-right px-4 py-3 font-medium">支払い金額</th>
                <th className="text-left px-4 py-3 font-medium">支払い先</th>
                <th className="text-center px-4 py-3 font-medium">警告</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => {
                const hasWarn = !r.date || !r.amount || !r.shop;
                return (
                  <tr
                    key={i}
                    className={`border-t border-mist ${
                      i % 2 === 0 ? "bg-white" : "bg-paper"
                    }`}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-ink/70 max-w-[180px] truncate">
                      {r.fileName}
                    </td>
                    <td className="px-4 py-2.5">
                      {r.date ? (
                        <span className="font-mono text-xs">{r.date}</span>
                      ) : (
                        <span className="text-warn text-xs">未取得</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {r.amount != null ? (
                        <span className="font-mono text-xs">
                          ¥{r.amount.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-warn text-xs">未取得</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 max-w-[160px] truncate text-xs">
                      {r.shop ?? (
                        <span className="text-warn text-xs">未取得</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {hasWarn ? (
                        <span className="inline-block w-2 h-2 rounded-full bg-warn" title="欠損あり" />
                      ) : (
                        <span className="inline-block w-2 h-2 rounded-full bg-success" title="正常" />
                      )}
                    </td>
                  </tr>
                );
              })}
              {results.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-ink/30 text-sm">
                    処理結果なし
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 重複一覧 */}
      {duplicates.length > 0 && (
        <div>
          <p className="text-sm font-medium text-warn mb-2">
            重複スキップ <span className="font-semibold">{duplicates.length}</span> 件
          </p>
          <ul className="space-y-1">
            {duplicates.map((d, i) => (
              <li
                key={i}
                className="flex items-center gap-2 text-xs bg-warn/5 border border-warn/20 rounded-lg px-3 py-2"
              >
                <span className="font-mono text-ink/60 truncate">{d.fileName}</span>
                <span className="text-warn/70 shrink-0">— {d.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
