/**
 * /api/usage
 * OCR使用回数の取得・更新。SupabaseからFirestoreへ移行。
 * GET  → 現在の使用回数を返す
 * POST → 使用回数を更新する
 */

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { currentMonth } from "@/lib/util";

const MAX_OCR_COUNT = parseInt(process.env.MAX_OCR_COUNT ?? "1000", 10);
const DOC_ID = "global"; // ユーザー認証未実装時はグローバル1レコード運用

async function getUsageDoc() {
  return adminDb.collection("usage").doc(DOC_ID);
}

export async function GET() {
  try {
    const ref = await getUsageDoc();
    const snap = await ref.get();

    if (!snap.exists) {
      return NextResponse.json({ count: 0, month: currentMonth(), max: MAX_OCR_COUNT });
    }

    const data = snap.data()!;
    const month = currentMonth();

    // 月が変わっていたらリセット
    if (data.month !== month) {
      return NextResponse.json({ count: 0, month, max: MAX_OCR_COUNT });
    }

    return NextResponse.json({ count: data.count, month, max: MAX_OCR_COUNT });
  } catch (err) {
    console.error("usage GET error:", err);
    return NextResponse.json({ error: "Failed to fetch usage" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { count } = await req.json();
    const month = currentMonth();

    const ref = await getUsageDoc();
    await ref.set({ count, month }, { merge: true });

    return NextResponse.json({ count, month, max: MAX_OCR_COUNT });
  } catch (err) {
    console.error("usage POST error:", err);
    return NextResponse.json({ error: "Failed to update usage" }, { status: 500 });
  }
}
