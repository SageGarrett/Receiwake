# Receipt2Excel — Next.js版

レシート画像をAzure Form RecognizerでOCRし、Excelに出力するWebアプリ。  
StreamlitからNext.js App Router + TypeScriptに移植。

## 技術スタック

| 旧 (Python/Streamlit) | 新 (Next.js) |
|---|---|
| Streamlit | Next.js 14 App Router |
| Python | TypeScript |
| openpyxl | ExcelJS |
| pdf2image (Poppler) | pdf-to-png-converter |
| pillow_heif | heic-convert |
| Pillow / sharp | sharp |
| Supabase (usage管理) | Firebase Firestore |
| 認証なし | Firebase Authentication（準備済み） |
| ローカルファイル保存 | インメモリ処理 + ZIPダウンロード |

## ディレクトリ構成

```
src/
├── app/
│   ├── api/
│   │   ├── ocr/route.ts       # OCR実行 + 重複チェック
│   │   ├── export/route.ts    # Excel生成 + ZIP出力
│   │   └── usage/route.ts     # OCR使用回数管理 (Firestore)
│   ├── page.tsx               # メイン画面
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── DropZone.tsx           # ファイルアップロードUI
│   ├── ResultTable.tsx        # OCR結果テーブル
│   └── UsageBar.tsx           # 使用回数プログレスバー
└── lib/
    ├── types.ts               # 共通型定義
    ├── extractors.ts          # OCRフォールバック抽出 (extractors.py移植)
    ├── util.ts                # 正規化ユーティリティ (util.py移植)
    ├── filterDuplicates.ts    # 重複チェック (filter_duplicates_and_rename.py移植)
    ├── excelExporter.ts       # Excel生成 (excel_exporter.py移植)
    ├── ocr.ts                 # Azure OCR処理 (processor.py移植)
    ├── firebase.ts            # Firebase クライアントSDK
    └── firebaseAdmin.ts       # Firebase Admin SDK (サーバー専用)
```

## セットアップ

```bash
# 1. 依存インストール
npm install

# 2. 環境変数を設定
cp .env.local.example .env.local
# .env.local を編集して各キーを入力

# 3. 開発サーバー起動
npm run dev
```

## 環境変数

`.env.local.example` を参照。

| 変数 | 説明 |
|---|---|
| `AZURE_ENDPOINT` | Azure Form Recognizer エンドポイント |
| `AZURE_KEY` | Azure APIキー |
| `FIREBASE_PROJECT_ID` | Firebase プロジェクトID |
| `FIREBASE_CLIENT_EMAIL` | サービスアカウントのメール |
| `FIREBASE_PRIVATE_KEY` | サービスアカウントの秘密鍵 |
| `NEXT_PUBLIC_FIREBASE_*` | クライアント用Firebase設定 |
| `MAX_OCR_COUNT` | 月間OCR上限（デフォルト: 1000） |

## Firestore 構造

```
usage/
  global/        # OCR使用回数（認証追加後はユーザーIDに変更）
    count: number
    month: "YYYY-MM"
```

## API エンドポイント

| Route | Method | 説明 |
|---|---|---|
| `/api/ocr` | POST | OCR実行・重複チェック |
| `/api/export` | POST | Excel生成・ZIP出力 |
| `/api/usage` | GET | 使用回数取得 |
| `/api/usage` | POST | 使用回数更新 |

## Streamlitからの主な変更点

- **ファイルリネーム**: サーバーレス環境のためローカルファイル操作をやめ、インメモリでファイル名フィールドを更新
- **認証**: Firebase Authentication を導入準備済み（現在はグローバル1レコード運用）
- **デバッグ出力**: ocr_debugディレクトリへの出力は廃止（本番不要なため）
- **ocr_count.json**: Firestoreに完全移行、不要
