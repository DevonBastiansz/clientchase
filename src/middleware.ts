import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const OWNER_PAGES = ["/dashboard", "/templates", "/settings"];
const OWNER_APIS = [
  "/api/requests",
  "/api/templates",
  "/api/settings",
  "/api/billing/checkout",
  "/api/workspace/origin",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const ownerPage = OWNER_PAGES.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const ownerApi = OWNER_APIS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const ownerFile = pathname.startsWith("/api/files/") && !request.nextUrl.searchParams.get("token");

  if ((ownerPage || ownerApi || ownerFile) && !hasSession && process.env.AUTH_MODE !== "grok-bot") {
    if (ownerPage) {
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.search = "";
      return NextResponse.redirect(login);
    }
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/templates",
    "/templates/:path*",
    "/settings",
    "/settings/:path*",
    "/api/:path*",
  ],
};
