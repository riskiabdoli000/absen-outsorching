import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { runPushReminderCycle } from "@/lib/push-reminder";

async function handleTrigger(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");
  const secretMatched =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  if (!secretMatched) {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const summary = await runPushReminderCycle(new Date());
    return NextResponse.json({
      ok: true,
      ...summary,
    });
  } catch (error) {
    console.error("Cron push reminder error:", error);
    return NextResponse.json(
      { ok: false, error: "Gagal menjalankan pengingat push notifikasi." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleTrigger(request);
}

export async function POST(request: NextRequest) {
  return handleTrigger(request);
}
