import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

const EKSEKUTIF_ALLOWED_PREFIXES = [
  "/admin/absensi",
  "/admin/logbook",
  "/admin/karyawan",
  "/admin/izin",
  "/admin/aktivitas",
  "/admin/pengaturan",
];

function isAllowedForEksekutif(pathname: string): boolean {
  if (pathname === "/admin") return true;
  return EKSEKUTIF_ALLOWED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isMobileRoute = pathname.startsWith("/m");
  const isAdminRoute = pathname.startsWith("/admin");
  const isLoginRoute = pathname === "/login";

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (isLoginRoute) {
    if (session) {
      const target =
        session.role === "ADMIN" || session.role === "EKSEKUTIF"
          ? "/admin"
          : "/m";
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
  }

  if (isMobileRoute) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role !== "OUTSOURCING") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  if (isAdminRoute) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role === "EKSEKUTIF") {
      if (!isAllowedForEksekutif(pathname)) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
      return NextResponse.next();
    }
    if (session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/m", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/m/:path*", "/admin/:path*"],
};
