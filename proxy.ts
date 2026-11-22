import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";

// Redirects to /login when the session cookie is missing or invalid.
// /api/ingest and /api/export are excluded: they check the bearer token themselves.
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (await isValidSessionToken(token)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!login|api/ingest|api/export|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest).*)"],
};
