import { NextResponse } from "next/server";
import { getSession, SessionPayload } from "@/lib/auth";

export async function requireAdmin(): Promise<
  { session: SessionPayload; errorResponse?: never } | { session?: never; errorResponse: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (session.role !== "ADMIN") {
    return {
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { session };
}
